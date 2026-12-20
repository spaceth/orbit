import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import type { D1DatabaseLike, D1PreparedStatement } from "@/lib/archive/d1";

class SqliteStatement implements D1PreparedStatement {
  constructor(
    private readonly db: DatabaseSync,
    private readonly query: string,
    private readonly values: unknown[] = [],
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new SqliteStatement(this.db, this.query, values);
  }

  async first<T>(column?: string): Promise<T | null> {
    const row = this.db.prepare(this.query).get(...(this.values as SQLInputValue[])) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      return null;
    }
    if (column) {
      return (row[column] as T) ?? null;
    }
    return row as T;
  }

  async all<T>(): Promise<{ results: T[] }> {
    const results = this.db.prepare(this.query).all(...(this.values as SQLInputValue[])) as T[];
    return { results };
  }

  async run(): Promise<{ success: boolean; meta?: { changes?: number } }> {
    const result = this.db.prepare(this.query).run(...(this.values as SQLInputValue[]));
    return { success: true, meta: { changes: Number(result.changes) } };
  }
}

function wrapSqlite(db: DatabaseSync): D1DatabaseLike {
  return {
    prepare(query: string) {
      return new SqliteStatement(db, query);
    },
    async batch(statements: D1PreparedStatement[]) {
      const results = [];
      for (const statement of statements) {
        results.push(await statement.run());
      }
      return results;
    },
  };
}

export function createTestDb(): D1DatabaseLike {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  return wrapSqlite(db);
}

export function createEmptyTestDb(): D1DatabaseLike {
  return wrapSqlite(new DatabaseSync(":memory:"));
}
