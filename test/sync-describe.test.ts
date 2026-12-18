import { test, expect } from 'vitest';
import { describeStatus, describeTimes } from '../src/lib/sync/describe';
import { initialStatus } from '../src/lib/sync/runner';
import type { SyncStatus } from '../src/lib/sync/runner';

const at = (h: number, m: number, day = 28) => new Date(2026, 8, day, h, m).getTime();
const NOW = at(12, 45);
const s = (patch: Partial<SyncStatus>): SyncStatus => ({ ...initialStatus(), ...patch });

test('stan po ludzku, z godziną i terminem następnej próby', () => {
  expect(describeStatus(s({}), NOW)).toEqual({ text: 'Połączono', tone: 'ok', attention: false });
  expect(describeStatus(s({ at: at(12, 40) }), NOW).text).toBe('Zsynchronizowano 12:40');
  expect(describeStatus(s({ at: at(9, 5, 27) }), NOW).text).toBe('Zsynchronizowano 27.09 09:05');
  expect(describeStatus(s({ at: at(12, 40), pending: true }), NOW).text).toBe(
    'Zsynchronizowano 12:40 · zmiany czekają',
  );
  expect(describeStatus(s({ phase: 'busy' }), NOW)).toMatchObject({
    text: 'Synchronizuję…',
    tone: 'busy',
  });
  expect(describeStatus(s({ phase: 'busy', migrating: true }), NOW).text).toBe(
    'Przechodzę na [x]it!…',
  );
  expect(describeStatus(s({ phase: 'standby' }), NOW).text).toContain('inna karta');
  expect(describeStatus(s({ phase: 'offline', retryAt: at(12, 46) }), NOW)).toEqual({
    text: 'Brak połączenia — zmiany czekają — następna próba o 12:46',
    tone: 'warn',
    attention: false,
  });
  expect(describeStatus(s({ phase: 'rate-limit', retryAt: at(13, 0) }), NOW).text).toBe(
    'Limit zapytań GitHuba — następna próba o 13:00',
  );
  expect(describeStatus(s({ phase: 'auth' }), NOW)).toMatchObject({ tone: 'error' });
  expect(describeStatus(s({ phase: 'other', message: 'GitHub odpowiedział 500' }), NOW).text).toBe(
    'Błąd: GitHub odpowiedział 500',
  );
});

test('odrzucone zmiany wymagają uwagi, nawet gdy wszystko wysłane', () => {
  expect(
    describeStatus(s({ rejected: { names: ['x.md'], errors: ['x.md:1: zła'] } }), NOW).attention,
  ).toBe(true);
});

test('bez odrzuceń synchronizacja jest zdrowa — konflikty rozstrzyga repozytorium po cichu', () => {
  expect(describeStatus(s({ at: at(12, 40) }), NOW)).toMatchObject({
    tone: 'ok',
    attention: false,
  });
});

test('odrzucony dokument wstrzymuje wysyłkę, więc mówi o tym wprost i na czerwono', () => {
  // Odrzucenie nie mija samo: dopóki trwa, nic nie wychodzi
  // do magazynu (patrz `push`), więc żółta kropka obok „Zsynchronizowano"
  // kłamałaby, że dziennik jest odłożony.
  const r = describeStatus(
    s({ at: at(12, 40), rejected: { names: ['2026-09-25.xit'], errors: ['popsute'] } }),
    NOW,
  );
  expect(r.tone).toBe('error');
  expect(r.attention).toBe(true);
  expect(r.text).toContain('2026-09-25.xit');
  expect(r.text).toMatch(/wstrzymana|nic nie wychodzi|czeka na decyzję/);
});

test('ostatnia zmiana tutaj i w repozytorium (ostatni commit)', () => {
  expect(describeTimes(s({}), NOW)).toBeNull();
  expect(describeTimes(s({ localAt: at(12, 3) }), NOW)).toBe('Ostatnia zmiana: tutaj 12:03');
  expect(describeTimes(s({ localAt: at(12, 3), remoteAt: at(18, 30, 27) }), NOW)).toBe(
    'Ostatnia zmiana: tutaj 12:03 · w repozytorium 27.09 18:30',
  );
  expect(describeTimes(s({ remoteAt: at(12, 5) }), NOW)).toBe(
    'Ostatnia zmiana: w repozytorium 12:05',
  );
});
