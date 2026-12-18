import { test, expect, describe, beforeEach, afterEach, vi } from 'vitest';
import { emptySync, push } from '../src/lib/sync/engine';
import type { Accept, SyncState } from '../src/lib/sync/engine';
import { MemoryStore } from '../src/lib/sync/memory';
import { PULL_EVERY, PUSH_DELAY, RETRY_FIRST, RETRY_MAX, SyncRunner } from '../src/lib/sync/runner';
import type { SyncStatus } from '../src/lib/sync/runner';
import type { Change, Store } from '../src/lib/sync/store';
import type { Files } from '../src/lib/md/files';

/*
 * Zegar synchronizacji na magazynie w pamięci i udawanym czasie. „Aplikacja"
 * to tu zmienna z dokumentami: `apply` ją zastępuje i — jak zapis stanu
 * w prawdziwej aplikacji — zgłasza zmianę.
 */

const DAY = '2026-09-25.xit';
const base: Files = {
  '.diurnus.toml': '[day]\nstart = 6\n',
  'BACKLOG.xit': '# Backlog\n',
  [DAY]: '# 2026-09-25\n\n[ ] A\n',
};

/** Przyjmuje wszystko poza dokumentem oznaczonym jako popsuty. */
const strict: Accept = (files) => {
  const bad = Object.entries(files).filter(([, b]) => b.includes('ZEPSUTE'));
  return bad.length ? bad.map(([n]) => `${n}:1: popsute`) : true;
};

/** Magazyn, którego operacje czekają, aż test je puści. */
class GatedStore implements Store {
  private gate: Promise<void> | null = null;
  private open: (() => void) | null = null;
  constructor(readonly inner: MemoryStore) {}
  hold(): void {
    this.gate = new Promise((res) => (this.open = res));
  }
  release(): void {
    this.open?.();
    this.gate = null;
  }
  private async wait() {
    if (this.gate) await this.gate;
  }
  async list(since?: string) {
    await this.wait();
    return this.inner.list(since);
  }
  async read(name: string) {
    await this.wait();
    return this.inner.read(name);
  }
  async write(name: string, body: string, b: string | null) {
    await this.wait();
    return this.inner.write(name, body, b);
  }
  async remove(name: string, b: string) {
    await this.wait();
    return this.inner.remove(name, b);
  }
  async commit(changes: Change[], message: string) {
    await this.wait();
    return this.inner.commit(changes, message);
  }
}

interface Rig {
  store: MemoryStore;
  runner: SyncRunner;
  files: Files;
  st: SyncState;
  status: SyncStatus;
  notes: string[];
  applied: number;
  edit(name: string, body: string | null): void;
  settle(): Promise<void>;
}

async function rig(
  opts: {
    store?: MemoryStore;
    wrap?: (s: MemoryStore) => Store;
    fresh?: boolean;
    /** jak „aplikacja" zapisuje przyjęte dokumenty — domyślnie tak jak magazyn */
    rewrite?: (f: Files) => Files;
  } = {},
) {
  const store = opts.store ?? new MemoryStore();
  let st = emptySync();
  if (!opts.fresh) st = (await push(store, base, emptySync(), strict)).state;
  const r: Rig = {
    store,
    files: { ...base },
    st,
    status: null as unknown as SyncStatus,
    notes: [],
    applied: 0,
    runner: null as unknown as SyncRunner,
    edit(name, body) {
      r.files = { ...r.files };
      if (body === null) delete r.files[name];
      else r.files[name] = body;
      r.runner.changed();
    },
    async settle() {
      await vi.advanceTimersByTimeAsync(0);
      await r.runner.idle();
    },
  };
  r.runner = new SyncRunner({
    store: opts.wrap ? opts.wrap(store) : store,
    files: () => r.files,
    target: () => r.files,
    legacyOf: () => null,
    accept: strict,
    apply: (f) => {
      r.applied++;
      r.files = opts.rewrite ? opts.rewrite(f) : f;
      r.runner.changed();
    },
    load: () => r.st,
    save: (s) => (r.st = s),
    onStatus: (s) => (r.status = s),
    notify: (m) => r.notes.push(JSON.stringify(m)),
  });
  store.calls.list =
    store.calls.read =
    store.calls.write =
    store.calls.remove =
    store.calls.commit =
      0;
  return r;
}

const v2 = '# 2026-09-25\n\n[ ] A\n[ ] B\n';
const v3 = '# 2026-09-25\n\n[ ] A\n[ ] B\n[ ] C\n';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('wysyłanie po chwili ciszy', () => {
  test('seria edycji daje jeden zapis, 2 s po ostatniej', async () => {
    const r = await rig();
    r.edit(DAY, v2);
    expect(r.status.pending).toBe(true);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY - 500);
    r.edit(DAY, v3);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY - 500);
    expect(r.store.calls.write).toBe(0);
    await vi.advanceTimersByTimeAsync(500);
    await r.settle();
    expect(r.store.calls.write).toBe(1);
    expect(r.store.snapshot()[DAY]).toBe(v3);
    expect(r.status).toMatchObject({ phase: 'idle', pending: false, message: null });
    expect(r.status.at).toBe(Date.now());
  });

  test('bez zmian nie ma rozmowy z magazynem', async () => {
    const r = await rig();
    r.runner.changed();
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.calls).toEqual({ list: 0, read: 0, write: 0, remove: 0, commit: 0 });
    expect(r.status?.phase ?? 'idle').toBe('idle');
  });

  test('„flush" wysyła od razu (karta chowa się w tle)', async () => {
    const r = await rig();
    r.edit(DAY, v2);
    r.runner.flush();
    await r.settle();
    expect(r.store.snapshot()[DAY]).toBe(v2);
    // Zaplanowane wysłanie nie powtarza zapisu.
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.calls.write).toBe(1);
  });

  test('usunięty dokument znika z magazynu', async () => {
    const r = await rig();
    r.edit('BACKLOG.xit', null);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.snapshot()).not.toHaveProperty('BACKLOG.xit');
  });
});

describe('pobieranie', () => {
  test('zmiana z magazynu wchodzi do stanu; bez zmian — jedno tanie żądanie spisu', async () => {
    const r = await rig();
    r.runner.pull();
    await r.settle();
    expect(r.store.calls).toEqual({ list: 1, read: 0, write: 0, remove: 0, commit: 0 });
    expect(r.applied).toBe(0);

    r.store.put(DAY, v2);
    r.runner.pull();
    await r.settle();
    expect(r.files[DAY]).toBe(v2);
    expect(r.applied).toBe(1);
    // Wejście do stanu to zmiana stanu, ale nie ma czego wysyłać.
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.calls.write).toBe(0);
    expect(r.status.pending).toBe(false);
  });

  test('po pobraniu od razu idzie to, co czekało lokalnie', async () => {
    const r = await rig();
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] z telefonu\n');
    r.edit(DAY, v2);
    r.runner.pull();
    await r.settle();
    expect(r.files['BACKLOG.xit']).toContain('z telefonu');
    expect(r.store.snapshot()[DAY]).toBe(v2);
    expect(r.status.pending).toBe(false);
  });

  test('jedna operacja naraz; prośba w trakcie idzie następną turą', async () => {
    let gated!: GatedStore;
    const r = await rig({ wrap: (s) => (gated = new GatedStore(s)) });
    gated.hold();
    r.edit(DAY, v2);
    r.runner.flush();
    await vi.advanceTimersByTimeAsync(0);
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] nowe\n');
    r.runner.pull();
    r.runner.pull();
    await vi.advanceTimersByTimeAsync(0);
    expect(r.store.calls.list).toBe(0);
    expect(r.status.phase).toBe('busy');
    gated.release();
    await r.settle();
    // Każda tura zaczyna od magazynu: pierwsza (wysłanie) i druga (prośby zgłoszone w jej trakcie).
    expect(r.store.calls.write).toBe(1);
    expect(r.store.calls.list).toBe(2);
    expect(r.files['BACKLOG.xit']).toContain('nowe');
  });

  test('edycja w trakcie pobrania zostaje; dokument z magazynu wchodzi na bieżący stan', async () => {
    let gated!: GatedStore;
    const r = await rig({ wrap: (s) => (gated = new GatedStore(s)) });
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] z telefonu\n');
    gated.hold();
    r.runner.pull();
    await vi.advanceTimersByTimeAsync(0);
    r.edit(DAY, v2); // w czasie rozmowy z magazynem
    gated.release();
    await r.settle();
    expect(r.files['BACKLOG.xit']).toContain('z telefonu');
    expect(r.files[DAY]).toBe(v2);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.snapshot()[DAY]).toBe(v2);
  });

  test('edycja tego samego dokumentu w trakcie pobrania przegrywa: wygrywa magazyn, po cichu', async () => {
    let gated!: GatedStore;
    const r = await rig({ wrap: (s) => (gated = new GatedStore(s)) });
    r.store.put(DAY, v2);
    gated.hold();
    r.runner.pull();
    await vi.advanceTimersByTimeAsync(0);
    r.edit(DAY, v3);
    gated.release();
    await r.settle();
    expect(r.files[DAY]).toBe(v2);
    expect(r.notes).toEqual([]);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    // Magazyn wygrał i nic nie nadpisało jego wersji.
    expect(r.store.snapshot()[DAY]).toBe(v2);
  });
  test('gdy dokument z magazynu nie pasuje do stanu zmienionego w trakcie, nic nie wchodzi, a pobranie ocenia go od nowa', async () => {
    let gated!: GatedStore;
    const r = await rig({ wrap: (s) => (gated = new GatedStore(s)) });
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] z telefonu\n');
    gated.hold();
    r.runner.pull();
    await vi.advanceTimersByTimeAsync(0);
    // „Stan", z którym dokument z magazynu się nie składa (tu: znacznik dla `strict`).
    vi.setSystemTime(Date.now() + 60_000);
    const editedAt = Date.now();
    r.edit(DAY, '# 2026-09-25\n\nZEPSUTE\n');
    gated.release();
    await r.settle();
    expect(r.applied).toBe(0);
    // Edycja w trakcie pobrania (i cofnięte uzgodnienie) nie gubi swojej chwili.
    expect(r.st.localAt).toBe(editedAt);
    expect(r.status.localAt).toBe(editedAt);
    expect(r.files['BACKLOG.xit']).toBe(base['BACKLOG.xit']);
    // Drugie pobranie ocenia backlog na bieżącym stanie i blokuje go jak każdy nieprzyjęty dokument.
    expect(r.st.blocked).toHaveProperty('BACKLOG.xit');
    expect(r.status.rejected?.names).toEqual(['BACKLOG.xit']);
  });
});

describe('magazyn jest jedynym źródłem prawdy', () => {
  test('ten sam dokument zmieniony tu i w magazynie: wygrywa magazyn, bez komunikatu i bez nadpisywania', async () => {
    const r = await rig();
    r.store.put(DAY, v2);
    r.edit(DAY, v3);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.files[DAY]).toBe(v2);
    expect(r.notes).toEqual([]);
    expect(r.status).toMatchObject({ phase: 'idle', pending: false, rejected: null });
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.snapshot()[DAY]).toBe(v2);
    expect(r.store.calls.write).toBe(0);
  });

  test('dokument, który aplikacja zapisuje inaczej niż magazyn, nie wraca do magazynu', async () => {
    // Np. import kalendarza zapisał plik po swojemu albo kategoria trafiła do archiwum:
    // aplikacja przepisuje #dom na #rodzina, ale to nie jest edycja.
    const r = await rig({ rewrite: (f) => ({ ...f, [DAY]: f[DAY]!.replace('#dom', '#rodzina') }) });
    r.store.put(DAY, '# 2026-09-25\n\n[x] Septifos #dom\n');
    r.runner.pull();
    await r.settle();
    expect(r.files[DAY]).toBe('# 2026-09-25\n\n[x] Septifos #rodzina\n');
    expect(r.status.pending).toBe(false);
    expect(r.st.localAt).toBeUndefined();
    await vi.advanceTimersByTimeAsync(10 * PUSH_DELAY);
    r.runner.pull();
    await r.settle();
    expect(r.store.snapshot()[DAY]).toBe('# 2026-09-25\n\n[x] Septifos #dom\n');
    expect(r.store.calls.write).toBe(0);

    // Dopiero prawdziwa edycja wysyła dokument — w zapisie aplikacji.
    r.edit(DAY, '# 2026-09-25\n\n[x] Septifos #rodzina\n[ ] nowe\n');
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.snapshot()[DAY]).toBe('# 2026-09-25\n\n[x] Septifos #rodzina\n[ ] nowe\n');
    expect(r.status.pending).toBe(false);
  });

  test('dokument, którego aplikacja po przyjęciu nie zapisuje, nie znika z magazynu', async () => {
    const r = await rig({
      rewrite: (f) => Object.fromEntries(Object.entries(f).filter(([n]) => n !== 'BACKLOG.xit')),
    });
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] z telefonu\n');
    r.runner.pull();
    await r.settle();
    expect(r.files).not.toHaveProperty('BACKLOG.xit');
    expect(r.status.pending).toBe(false);
    await vi.advanceTimersByTimeAsync(10 * PUSH_DELAY);
    await r.settle();
    expect(r.store.snapshot()['BACKLOG.xit']).toBe('# Backlog\n\n[ ] z telefonu\n');
    expect(r.store.calls.remove).toBe(0);
  });

  test('edycja innego dokumentu sprzed pobrania dalej czeka i idzie do magazynu', async () => {
    const r = await rig({ rewrite: (f) => ({ ...f, [DAY]: f[DAY]!.replace('#dom', '#rodzina') }) });
    r.edit('BACKLOG.xit', '# Backlog\n\n[ ] moje\n');
    r.store.put(DAY, '# 2026-09-25\n\n[x] Septifos #dom\n');
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.store.snapshot()['BACKLOG.xit']).toBe('# Backlog\n\n[ ] moje\n');
    expect(r.store.snapshot()[DAY]).toBe('# 2026-09-25\n\n[x] Septifos #dom\n');
    expect(r.status.pending).toBe(false);
  });

  test('popsuty dokument w magazynie nie wchodzi i nie jest pobierany od nowa', async () => {
    const r = await rig();
    r.store.put(DAY, '# 2026-09-25\n\nZEPSUTE\n');
    r.runner.pull();
    await r.settle();
    expect(r.files[DAY]).toBe(base[DAY]);
    expect(r.status.rejected).toEqual({ names: [DAY], errors: [`${DAY}:1: popsute`] });
    expect(r.notes.at(-1)).toContain('popsute');

    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] X\n');
    const reads = r.store.calls.read;
    r.runner.pull();
    await r.settle();
    expect(r.store.calls.read).toBe(reads + 1); // tylko backlog
    expect(r.status.rejected).not.toBeNull();

    // Ktoś poprawił dokument — wchodzi, a odrzucenie znika.
    r.store.put(DAY, v2);
    r.runner.pull();
    await r.settle();
    expect(r.files[DAY]).toBe(v2);
    expect(r.status.rejected).toBeNull();
  });
});

describe('bez sieci i błędy', () => {
  test('brak sieci: zmiany czekają, ponowienia co 5 s, 10 s, 20 s…', async () => {
    const r = await rig();
    r.store.failNext('offline', 'offline', 'offline');
    r.edit(DAY, v2);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.status).toMatchObject({ phase: 'offline', pending: true });
    expect(r.status.retryAt).toBe(Date.now() + RETRY_FIRST);

    // Edycja w czasie przerwy nie przyspiesza prób. Próbą jest sprawdzenie
    // magazynu, od którego zaczyna się każda tura.
    r.edit(DAY, v3);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    expect(r.store.calls.list).toBe(1);

    await vi.advanceTimersByTimeAsync(RETRY_FIRST - PUSH_DELAY);
    await r.settle();
    expect(r.store.calls.list).toBe(2);
    expect(r.status.retryAt).toBe(Date.now() + 2 * RETRY_FIRST);
    await vi.advanceTimersByTimeAsync(2 * RETRY_FIRST);
    await r.settle();
    expect(r.status.retryAt).toBe(Date.now() + 4 * RETRY_FIRST);
    await vi.advanceTimersByTimeAsync(4 * RETRY_FIRST);
    await r.settle();
    expect(r.status).toMatchObject({ phase: 'idle', pending: false, retryAt: null });
    expect(r.store.snapshot()[DAY]).toBe(v3);
  });

  test('odstęp rośnie najwyżej do 5 minut', async () => {
    const r = await rig();
    r.store.failNext(...Array<'offline'>(12).fill('offline'));
    r.runner.pull();
    await r.settle();
    for (let i = 0; i < 10; i++) {
      await vi.advanceTimersByTimeAsync(r.status.retryAt! - Date.now());
      await r.settle();
    }
    expect(r.status.retryAt! - Date.now()).toBe(RETRY_MAX);
  });

  test('powrót sieci: próba od razu, a nieudane pobranie jest powtarzane', async () => {
    const r = await rig();
    r.store.failNext('offline');
    r.store.put(DAY, v2);
    r.runner.pull();
    await r.settle();
    expect(r.status.phase).toBe('offline');
    r.runner.online();
    await r.settle();
    expect(r.files[DAY]).toBe(v2);
    expect(r.status.phase).toBe('idle');
  });

  test('token bez dostępu: synchronizacja staje, dane lokalne zostają', async () => {
    const r = await rig();
    r.store.failNext('auth');
    r.edit(DAY, v2);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.status).toMatchObject({ phase: 'auth', pending: true, retryAt: null });
    const calls = { ...r.store.calls };
    r.edit(DAY, v3);
    r.runner.pull();
    r.runner.online();
    await vi.advanceTimersByTimeAsync(RETRY_MAX);
    await r.settle();
    expect(r.store.calls).toEqual(calls);
    expect(r.files[DAY]).toBe(v3);
  });

  test('limit: czekanie tyle, ile każe magazyn — powrót sieci go nie skraca', async () => {
    const r = await rig();
    r.store.failNext('rate-limit'); // MemoryStore: 1 s
    r.edit(DAY, v2);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    expect(r.status.phase).toBe('rate-limit');
    r.runner.online();
    await r.settle();
    expect(r.store.calls.list).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    await r.settle();
    expect(r.store.snapshot()[DAY]).toBe(v2);
    expect(r.status.phase).toBe('idle');
  });

  test('zatrzymany runner nic już nie robi', async () => {
    const r = await rig();
    r.edit(DAY, v2);
    r.runner.stop();
    await vi.advanceTimersByTimeAsync(PULL_EVERY);
    await r.settle();
    expect(r.store.calls.write).toBe(0);
  });
});

describe('magazyn najpierw', () => {
  test('przed wysłaniem tura sprawdza magazyn i wpuszcza jego zmiany', async () => {
    const r = await rig();
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] z telefonu\n');
    r.edit(DAY, v2);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    // Zmiana z telefonu weszła w tej samej turze, a nie dopiero przy następnym sprawdzeniu.
    expect(r.files['BACKLOG.xit']).toContain('z telefonu');
    expect(r.store.snapshot()[DAY]).toBe(v2);
    expect(r.store.calls.list).toBe(1);
    expect(r.status).toMatchObject({ phase: 'idle', pending: false });
  });

  test('chwile ostatniej zmiany: lokalnej edycji i ostatniego commita w magazynie', async () => {
    vi.setSystemTime(new Date(2026, 9, 21, 12, 0));
    const r = await rig();
    vi.setSystemTime(new Date(2026, 9, 21, 12, 3));
    r.edit(DAY, v2);
    expect(r.status.localAt).toBe(new Date(2026, 9, 21, 12, 3).getTime());
    expect(r.st.localAt).toBe(r.status.localAt);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY);
    await r.settle();
    // Własny zapis jest ostatnią zmianą w magazynie.
    expect(r.status.remoteAt).toBe(new Date(2026, 9, 21, 12, 3, 2).getTime());

    // Zmiana z innego urządzenia przesuwa chwilę magazynu, nie lokalną.
    vi.setSystemTime(new Date(2026, 9, 21, 12, 30));
    r.store.put('BACKLOG.xit', '# Backlog\n\n[ ] z telefonu\n');
    r.runner.pull();
    await r.settle();
    expect(r.status.remoteAt).toBe(new Date(2026, 9, 21, 12, 30).getTime());
    expect(r.status.localAt).toBe(new Date(2026, 9, 21, 12, 3).getTime());
  });
});

test('po odświeżeniu strony blokada w magazynie jest widoczna od razu', () => {
  // Blokada żyje w zapisanym uzgodnieniu, a opis odrzucenia — tylko w pamięci
  // karty. Bez tego po przeładowaniu wysyłka milczała (patrz `push`), a widok
  // nie mówił dlaczego: synchronizacja wyglądała na zdrową.
  const st: SyncState = { ...emptySync(), blocked: { [DAY]: 'v1' } };
  const runner = new SyncRunner({
    store: new MemoryStore(),
    files: () => base,
    target: () => base,
    legacyOf: () => null,
    accept: strict,
    apply: () => {},
    load: () => st,
    save: () => {},
    onStatus: () => {},
  });
  expect(runner.current.rejected?.names).toEqual([DAY]);
  expect(runner.current.rejected?.errors.join(' ')).toContain(DAY);
});

test('po odświeżeniu strony chwile ostatnich zmian są widoczne od razu, przed pierwszą turą', () => {
  const st: SyncState = { ...emptySync(), localAt: 1000, remoteAt: 2000 };
  let status = null as unknown as SyncStatus;
  const runner = new SyncRunner({
    store: new MemoryStore(),
    files: () => base,
    target: () => base,
    legacyOf: () => null,
    accept: strict,
    apply: () => {},
    load: () => st,
    save: () => {},
    onStatus: (x) => (status = x),
  });
  expect(runner.current).toMatchObject({ localAt: 1000, remoteAt: 2000 });
  expect(status).toBeNull(); // nic jeszcze nie zgłoszone — widok bierze `current`
});
