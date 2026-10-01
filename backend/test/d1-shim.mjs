// A small D1 stand-in built on node:sqlite, so the Worker can be tested for
// real without deploying. Implements only the slice of the D1 API worker.js
// uses: prepare().bind().first()/.all()/.run().
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function makeDB(schemaPath) {
  const db = new DatabaseSync(':memory:');
  // node:sqlite executes one statement at a time. Strip comments first: a
  // semicolon inside a -- comment would otherwise split a statement in half.
  const sql = readFileSync(schemaPath, 'utf8')
    .split('\n').map((line) => line.replace(/--.*$/, '')).join('\n');
  for (const stmt of sql.split(';')) {
    const s = stmt.trim();
    if (s) db.exec(s + ';');
  }
  return {
    _raw: db,
    prepare(sql) {
      let args = [];
      const api = {
        bind(...a) { args = a; return api; },
        first() {
          const r = db.prepare(sql).get(...args);
          return Promise.resolve(r === undefined ? null : r);
        },
        all() { return Promise.resolve({ results: db.prepare(sql).all(...args) }); },
        run() {
          const r = db.prepare(sql).run(...args);
          return Promise.resolve({ meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } });
        }
      };
      return api;
    }
  };
}
