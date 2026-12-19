import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { loadRoute, req } from './route-helper.mjs';

const { GET, OPTIONS } = await loadRoute('app/api/signals/history/route.ts');

function makeHistory(count) {
  return Array.from({ length: count }, (_, i) => ({
    asOf: `2026-12-${String(20 - i).padStart(2, '0')}`,
    stories: 500 + i,
    rising: [{ name: `Name ${i + 1}`, stage: 'rising', stories: 8, expected: 1.5 }],
    mostCovered: [{ name: `Lab ${i + 1}`, stories: 30 }],
  }));
}

function mockHistory(t, weeks) {
  const realRead = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) =>
    String(file).endsWith('signals-history.json') ? JSON.stringify(weeks) : realRead(file, ...args));
}

test('GET /api/signals/history returns up to 12 weeks by default with cache headers', async (t) => {
  mockHistory(t, makeHistory(14));
  const res = await GET(req('/api/signals/history'));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control') || '', /max-age=600/);
  const body = await res.json();
  assert.equal(body.weeks.length, 12);
  assert.equal(body.total, 14);
  assert.equal(body.weeks[0].asOf, '2026-12-20');
  assert.match(body.license, /CC BY 4\.0/);
});

test('GET /api/signals/history?weeks=2 returns 2 weeks', async (t) => {
  mockHistory(t, makeHistory(6));
  const res = await GET(req('/api/signals/history?weeks=2'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.weeks.length, 2);
  assert.equal(body.total, 6);
  assert.equal(body.weeks[0].asOf, '2026-12-20');
  assert.equal(body.weeks[1].asOf, '2026-12-19');
});

test('GET /api/signals/history rejects invalid weeks values with 400', async () => {
  for (const val of ['0', 'abc', '13', '-1', '1.5', '']) {
    const res = await GET(req(`/api/signals/history?weeks=${encodeURIComponent(val)}`));
    assert.equal(res.status, 400, `expected 400 for weeks=${val}`);
    const body = await res.json();
    assert.equal(typeof body.error, 'string');
    assert.ok(body.error.length > 0);
  }
});

test('OPTIONS /api/signals/history returns 204 with CORS and cache headers', () => {
  const res = OPTIONS();
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('cache-control') || '', /max-age=600/);
});
