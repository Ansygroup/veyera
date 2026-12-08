// A tiny D1-compatible facade over node:sqlite, so the worker's SQL runs against a
// real SQLite engine in tests. Only the surface the worker uses is implemented.
import { createRequire } from "node:module";

// Loaded through require so Vite does not try to bundle Node's builtin SQLite.
const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (path: string) => any };

export function makeD1() {
  const db = new DatabaseSync(":memory:");
  const d1 = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          params = values;
          return statement;
        },
        async first<T>(column?: string): Promise<T | null> {
          const row = db.prepare(sql).get(...(params as never[])) as Record<string, unknown> | undefined;
          if (!row) return null;
          return column ? ((row[column] as T) ?? null) : (row as T);
        },
        async all<T>() {
          return { results: db.prepare(sql).all(...(params as never[])) as T[], success: true };
        },
        async run() {
          const info = db.prepare(sql).run(...(params as never[]));
          return { success: true, meta: { changes: Number(info.changes) } };
        },
      };
      return statement;
    },
    async exec(sql: string) {
      db.exec(sql);
      return { count: 0, duration: 0 };
    },
  };
  return { d1: d1 as unknown as D1Database, raw: db };
}
