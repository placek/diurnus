// @vitest-environment jsdom
import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { FakeGitHub } from './fake-github';
import { TODAY, resetDom, seed, task } from './helpers';
import { PULL_EVERY } from '../src/lib/sync/runner';

/*
 * Synchronizacja w działającej aplikacji, na udawanym API GitHuba: start,
 * wysłanie po edycji, pobranie po powrocie do karty, brak sieci. Zegar jest
 * udawany, więc 2 s i 20 s mijają od razu.
 */

const DAY = `${TODAY}.xit`;

function connect(gh: FakeGitHub, state: unknown = { docs: {}, blocked: {} }) {
  localStorage.setItem(
    'diurnus.sync',
    JSON.stringify({
      config: {
        kind: 'github',
        owner: gh.owner,
        repo: gh.repo,
        branch: 'main',
        dir: '',
        token: gh.token,
      },
      state,
    }),
  );
}

let unmountApp: (() => void) | null = null;

async function start() {
  const { mount, unmount, flushSync } = await import('svelte');
  const App = (await import('../src/App.svelte')).default;
  // Aplikacja z poprzedniego testu musi zniknąć razem ze swoimi nasłuchami,
  // inaczej jej synchronizacja pisałaby do magazynu następnego testu.
  const inst = mount(App, { target: document.body });
  unmountApp = () => void unmount(inst);
  flushSync();
  const state = await import('../src/state.svelte');
  const m = { flush: flushSync, app: state.app, state };
  const sync = await import('../src/sync.svelte');
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(0);
    await sync.syncIdle();
    m.flush();
  };
  await settle();
  return { ...m, sync, settle };
}

const texts = (items: readonly { text: string }[]) => items.map((i) => i.text);

/** Edycja w aplikacji: nowa treść pierwszej pozycji, zwykłą drogą zapisu stanu. */
function rename(state: typeof import('../src/state.svelte'), text: string): void {
  state.commit(() => {
    state.app.S.items = state.app.S.items.map((i, k) => (k === 0 ? { ...i, text } : i));
  });
}

let gh: FakeGitHub;

beforeEach(() => {
  resetDom();
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  // Sekundowy zegar aplikacji nie ma tu nic do roboty, a przy minutach udawanego
  // czasu przerysowuje nagłówek setki razy — wyłączony.
  const every = globalThis.setInterval;
  vi.stubGlobal('setInterval', ((fn: () => void, ms?: number) =>
    ms === 1000 ? 0 : every(fn, ms)) as typeof setInterval);
  gh = new FakeGitHub({ 'README.md': '# Mój dziennik\n' });
  vi.stubGlobal('fetch', gh.fetch);
});

afterEach(() => {
  unmountApp?.();
  unmountApp = null;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('bez połączonego magazynu nie ma ani jednego żądania', async () => {
  seed([task('a')]);
  const { sync, state } = await start();
  rename(state, 'b');
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(gh.log).toEqual([]);
  expect(sync.sync.status).toBeNull();
});

test('start: pusty magazyn dostaje dziennik; README zostaje nietknięte', async () => {
  seed([task('a')]);
  connect(gh);
  const { sync } = await start();
  expect(gh.paths(), JSON.stringify(gh.log.map((l) => l.path))).toEqual(
    ['.diurnus.toml', 'BACKLOG.xit', DAY, 'README.md'].sort(),
  );
  expect(gh.text(DAY)).toContain('[ ] a');
  expect(gh.text('README.md')).toBe('# Mój dziennik\n');
  expect(sync.sync.status).toMatchObject({ phase: 'idle', pending: false });
  const saved = JSON.parse(localStorage.getItem('diurnus.sync')!);
  expect(Object.keys(saved.state.docs).sort()).toEqual(
    ['.diurnus.toml', 'BACKLOG.xit', DAY].sort(),
  );
  expect(saved.config.token).toBe(gh.token);
});

test('edycja idzie do magazynu 2 s po ostatniej zmianie, jednym zapisem', async () => {
  seed([task('a')]);
  connect(gh);
  const { state, settle, sync } = await start();
  const writes = () => gh.log.filter((l) => l.method === 'PUT').length;
  const before = writes();

  rename(state, 'ab');
  expect(sync.sync.status?.pending).toBe(true);
  await vi.advanceTimersByTimeAsync(1000);
  rename(state, 'abc');
  await vi.advanceTimersByTimeAsync(1999);
  expect(writes()).toBe(before);
  await vi.advanceTimersByTimeAsync(1);
  await settle();
  expect(writes()).toBe(before + 1);
  expect(gh.text(DAY)).toContain('[ ] abc');
  expect(sync.sync.status?.pending).toBe(false);
});

test('zmiana z innego urządzenia wchodzi po powrocie do karty', async () => {
  seed([task('a')]);
  connect(gh);
  const { app, settle } = await start();
  gh.put(DAY, `[ ] a\n[ ] z telefonu\n`);

  await vi.advanceTimersByTimeAsync(15_000); // powrót sprawdza najwyżej co 10 s
  dispatchEvent(new Event('focus'));
  await settle();
  expect(texts(app.S.items)).toEqual(['a', 'z telefonu']);
  // Wejście zmiany nie odbija się zapisem z powrotem.
  await vi.advanceTimersByTimeAsync(5000);
  await settle();
  expect(gh.log.filter((l) => l.method === 'PUT' && l.path.endsWith(DAY))).toHaveLength(1);
});

test('co 20 s przy widocznej karcie sprawdzenie; bez zmian to jedno żądanie „bez zmian"', async () => {
  seed([task('a')]);
  connect(gh);
  const { settle } = await start();
  const since = (n: number) => gh.log.slice(n).map((l) => [l.method, l.status]);
  // Własne zapisy zmieniły drzewo, więc pierwsze sprawdzenie po nich pobiera
  // spis w całości (i datę ostatniego commita) — ale żadnego dokumentu, bo
  // wersje się zgadzają.
  let n = gh.log.length;
  await vi.advanceTimersByTimeAsync(PULL_EVERY);
  await settle();
  expect(since(n)).toEqual([
    ['GET', 200],
    ['GET', 200],
  ]);
  n = gh.log.length;
  await vi.advanceTimersByTimeAsync(PULL_EVERY);
  await settle();
  expect(since(n)).toEqual([['GET', 304]]);
});

test('zmiana z innego urządzenia pojawia się sama, a pisanie w innej pozycji nie traci fokusu', async () => {
  seed([task('a', null, { text: 'pierwsza' }), task('b', null, { text: 'druga' })]);
  connect(gh);
  const { app, settle } = await start();
  const ids = app.S.items.map((i) => i.id);
  // Ktoś pisze w drugiej pozycji…
  const input = () =>
    document.querySelector<HTMLInputElement>(`#list .item[data-id="${ids[1]}"] .item-text`)!;
  input().focus();
  input().setSelectionRange(2, 2);
  const el = input();
  // …a na telefonie przybywa pozycja w backlogu.
  gh.put('BACKLOG.xit', '[ ] z telefonu\n');
  await vi.advanceTimersByTimeAsync(PULL_EVERY);
  await settle();
  expect(app.S.items.map((i) => i.text)).toContain('z telefonu');
  // Te same pozycje, te same wiersze: fokus i karetka zostały.
  expect(app.S.items.filter((i) => i.state.tag === 'today-task').map((i) => i.id)).toEqual(ids);
  expect(input()).toBe(el);
  expect(document.activeElement).toBe(el);
  expect(el.selectionStart).toBe(2);
});

test('brak sieci: aplikacja działa, zmiana czeka i idzie po powrocie sieci', async () => {
  seed([task('a')]);
  connect(gh);
  const { state, settle, sync } = await start();
  gh.offline = true;
  rename(state, 'offline');
  await vi.advanceTimersByTimeAsync(2000);
  await settle();
  expect(sync.sync.status).toMatchObject({ phase: 'offline', pending: true });
  expect(state.app.S.items[0]!.text).toBe('offline');

  gh.offline = false;
  dispatchEvent(new Event('online'));
  await settle();
  expect(gh.text(DAY)).toContain('[ ] offline');
  expect(sync.sync.status).toMatchObject({ phase: 'idle', pending: false });
});

test('konflikt: wygrywa repozytorium, po cichu — bez komunikatu i bez nadpisywania', async () => {
  seed([task('a')]);
  connect(gh);
  const { state, settle } = await start();
  gh.put(DAY, `[ ] od nich\n`);
  rename(state, 'moje');
  await vi.advanceTimersByTimeAsync(2000);
  await settle();
  expect(texts(state.app.S.items)).toEqual(['od nich']);
  expect(state.app.toast).toBeNull();
  await vi.advanceTimersByTimeAsync(10_000);
  await settle();
  expect(gh.text(DAY)).toBe('[ ] od nich\n');
});

test('plik zapisany w repozytorium inaczej, niż zapisuje go aplikacja, nie wraca do repozytorium', async () => {
  // Import kalendarza albo ręczna poprawka zapisały dzień po swojemu: aplikacja
  // stawia wykonane na górze, ale repozytorium jest źródłem prawdy, a to nie edycja.
  seed([task('a')]);
  connect(gh);
  const { state, settle, sync } = await start();
  const theirs = `[ ] b\n[x] c\n`;
  gh.put(DAY, theirs);
  const writes = () => gh.log.filter((l) => l.method === 'PUT' || l.method === 'DELETE').length;
  const before = writes();
  vi.advanceTimersByTime(15_000);
  dispatchEvent(new Event('focus'));
  await settle();
  expect(texts(state.app.S.items)).toEqual(['b', 'c']);
  await vi.advanceTimersByTimeAsync(60_000);
  await settle();
  expect(gh.text(DAY)).toBe(theirs);
  expect(writes()).toBe(before);
  expect(sync.sync.status).toMatchObject({ phase: 'idle', pending: false });

  // Prawdziwa edycja wysyła dzień — już w zapisie aplikacji.
  rename(state, 'bb');
  await vi.advanceTimersByTimeAsync(2000);
  await settle();
  expect(gh.text(DAY)).toBe(`[x] c\n[ ] bb\n`);
});

test('token bez dostępu: stan „auth", żadnych dalszych prób', async () => {
  seed([task('a')]);
  gh.token = 'inny';
  connect(gh);
  gh.token = 'dobry-token';
  const { state, sync } = await start();
  expect(sync.sync.status?.phase).toBe('auth');
  const n = gh.log.length;
  rename(state, 'b');
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(0);
  expect(gh.log.length).toBe(n);
});

test('rozłączenie w innej karcie zatrzymuje synchronizację', async () => {
  seed([task('a')]);
  connect(gh);
  const { state, sync } = await start();
  const saved = localStorage.getItem('diurnus.sync')!;
  const off = JSON.stringify({ ...JSON.parse(saved), config: null });
  localStorage.setItem('diurnus.sync', off);
  dispatchEvent(
    new StorageEvent('storage', { key: 'diurnus.sync', oldValue: saved, newValue: off }),
  );
  expect(sync.sync.status).toBeNull();
  const n = gh.log.length;
  rename(state, 'b');
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(gh.log.length).toBe(n);
});

test('motyw jedzie z ustawieniami w .diurnus.toml; dopóki nikt go nie wybierze, plik go nie ma', async () => {
  seed([task('a')]);
  connect(gh);
  const { state, flush, settle } = await start();
  // Po aktualizacji nic się nie zmienia: każde urządzenie zostaje przy swoim motywie.
  expect(gh.text('.diurnus.toml')).not.toContain('theme');

  state.ui.settings = 'day';
  flush();
  document.querySelector<HTMLInputElement>('input[name="theme"][value="dark"]')!.click();
  flush();
  expect(document.documentElement.dataset.theme).toBe('dark');
  await vi.advanceTimersByTimeAsync(3000);
  await settle();
  expect(gh.text('.diurnus.toml')).toMatch(/^format = "xit"\ntheme = "dark"\n\n\[day\]/);

  // Inne urządzenie wybrało jasny — po powrocie do karty jest jasny i tutaj.
  gh.put('.diurnus.toml', gh.text('.diurnus.toml')!.replace('"dark"', '"light"'));
  await vi.advanceTimersByTimeAsync(15_000);
  dispatchEvent(new Event('focus'));
  await settle();
  expect(state.app.S.theme).toBe('light');
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(
    document.querySelector<HTMLInputElement>('input[name="theme"][value="light"]')!.checked,
  ).toBe(true);
});

test('bez wspólnego motywu działa motyw tej przeglądarki', async () => {
  seed([task('a')]);
  localStorage.setItem(
    'diurnus.prefs',
    JSON.stringify({ theme: 'dark', seenHelp: true, notify: false }),
  );
  connect(gh);
  const { state } = await start();
  expect(state.app.S.theme).toBeUndefined();
  expect(document.documentElement.dataset.theme).toBe('dark');
});

test('chwila ostatniej lokalnej zmiany przeżywa odświeżenie strony', async () => {
  seed([task('a')]);
  connect(gh);
  vi.setSystemTime(new Date(2026, 9, 21, 9, 0));
  const first = await start();
  vi.setSystemTime(new Date(2026, 9, 21, 9, 30));
  rename(first.state, 'edycja');
  await vi.advanceTimersByTimeAsync(3000);
  await first.settle();
  const editedAt = new Date(2026, 9, 21, 9, 30).getTime();
  expect(first.sync.sync.status?.localAt).toBe(editedAt);

  // Odświeżenie: aplikacja od nowa, z tego, co zostało w localStorage.
  unmountApp?.();
  unmountApp = null;
  document.body.innerHTML = '';
  vi.resetModules();
  vi.setSystemTime(new Date(2026, 9, 21, 10, 0));
  const again = await start();
  expect(again.sync.sync.status?.localAt).toBe(editedAt);
  expect(
    document.querySelector('.hdr-side [title*="Ostatnia zmiana"]')?.getAttribute('title'),
  ).toContain('tutaj 09:30');
});

test('po aktualizacji repozytorium w Markdownie przechodzi na [x]it! jednym commitem', async () => {
  const { renderLegacy, parseJournal } = await import('../src/lib/journal');
  const { planFirst, takeRemote } = await import('../src/lib/sync/engine');
  const { GitHubStore } = await import('../src/lib/sync/github');
  seed([task('a')]);
  // Przed aktualizacją: repozytorium i uzgodnienie z czasów plików Markdown.
  const first = await start();
  for (const [n, body] of Object.entries(renderLegacy(first.app.S))) gh.put(n, body);
  const store = new GitHubStore(
    { owner: gh.owner, repo: gh.repo, branch: 'main', dir: '', token: gh.token },
    gh.fetch,
  );
  const plan = await planFirst(store, {});
  const md = takeRemote(plan.snapshot, (f) => parseJournal(f).ok || ['nieczytelne']);
  expect(Object.keys(md.state.docs).sort()).toEqual(
    ['.diurnus.toml', 'BACKLOG.md', `${TODAY}.md`].sort(),
  );
  rename(first.state, 'niewysłane'); // lokalna zmiana, której repozytorium jeszcze nie ma
  unmountApp?.();

  connect(gh, md.state);
  gh.log.length = 0;
  const { sync, app } = await start();
  expect(gh.paths()).toEqual(['.diurnus.toml', 'BACKLOG.xit', DAY, 'README.md'].sort());
  expect(gh.text(DAY)).toBe('[ ] niewysłane\n');
  expect(gh.text('.diurnus.toml')).toMatch(/^format = "xit"\n/);
  expect(gh.messages.at(-1)).toBe('diurnus: przejście na [x]it!');
  expect(gh.log.filter((l) => l.method === 'PATCH')).toHaveLength(1);
  // Najpierw niewysłana zmiana w Markdownie, potem przejście — bez pojedynczych usunięć.
  expect(
    gh.log.filter((l) => l.method === 'PUT' || l.method === 'DELETE').map((l) => l.body?.message),
  ).toEqual([`diurnus: ${TODAY}.md`]);
  expect(texts(app.S.items)).toEqual(['niewysłane']);
  expect(sync.sync.status).toMatchObject({ phase: 'idle', pending: false, migrating: false });
  const saved = JSON.parse(localStorage.getItem('diurnus.sync')!);
  expect(Object.keys(saved.state.docs).sort()).toEqual(
    ['.diurnus.toml', 'BACKLOG.xit', DAY].sort(),
  );
});
