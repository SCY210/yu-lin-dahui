import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIncrementalStore, maximumSnapshotBytes } from '../lib/incremental-store';

// A minimal D1 stand-in: one table whose single row is `chars` characters long, no changes after the first read.
// It counts full table reads so the test can tell a kept snapshot (cursor read) from a fallback (full read).
function fakeDb(chars: number) {
  const payload = 'x'.repeat(chars);
  let fullReads = 0;
  const prepare = (sql: string) => ({ sql, bind() { return this; } });
  const db = {
    prepare,
    async batch(statements: { sql: string }[]) {
      return statements.map(({ sql }) => {
        if (sql.includes('MAX(revision)')) return { results: [{ revision: 1, cursor: 0, first: 0 }] };
        if (sql.startsWith('SELECT seq')) return { results: [] };
        if (sql.startsWith('SELECT id,payload FROM audits')) { fullReads++; return { results: [{ id: 'a', payload }] }; }
        return { results: [] };
      });
    },
  };
  return { db: db as unknown as D1Database, fullReads: () => fullReads };
}

test('a snapshot over the old 16 MiB cap is kept between reads', async () => {
  const chars = Math.ceil(17.5 * 1024 * 1024 / 2), { db, fullReads } = fakeDb(chars);
  assert.ok(2 * chars > 16 * 1024 * 1024 && 2 * chars < maximumSnapshotBytes);
  const store = createIncrementalStore(db, ['audits']);
  for (let i = 0; i < 3; i++) assert.equal((await store.read()).rows('audits')[0].payload.length, chars);
  assert.equal(fullReads(), 1, 'later reads use the change cursor, not a full read');
});

test('a snapshot over the cap still reads correctly, falls back to full reads and warns once', async () => {
  const chars = maximumSnapshotBytes / 2 + 1024, { db, fullReads } = fakeDb(chars);
  const warn = console.warn, warnings: unknown[][] = [];
  console.warn = (...args: unknown[]) => { warnings.push(args); };
  try {
    const store = createIncrementalStore(db, ['audits']);
    for (let i = 0; i < 3; i++) assert.equal((await store.read()).rows('audits')[0].payload.length, chars);
  } finally { console.warn = warn; }
  assert.equal(fullReads(), 3);
  assert.equal(warnings.length, 1);
  assert.match(String(warnings[0][0]), /over cap/);
});
