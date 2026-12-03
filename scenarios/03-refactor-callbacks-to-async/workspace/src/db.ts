export type Row = { id: string; [key: string]: unknown };
export type Callback<T> = (err: Error | null, result?: T) => void;

/**
 * Tiny in-memory database with an asynchronous, callback-based API.
 * Every operation completes on a later tick, like a real driver would.
 */
export class Db {
  private tables = new Map<string, Map<string, Row>>();
  private counters = new Map<string, number>();
  /** Test hook: when set, the next operation fails with this error (then it is cleared). */
  failNext: Error | null = null;

  private table(name: string): Map<string, Row> {
    let t = this.tables.get(name);
    if (!t) this.tables.set(name, (t = new Map()));
    return t;
  }

  private later<T>(cb: Callback<T>, fn: () => T): void {
    setImmediate(() => {
      if (this.failNext) {
        const err = this.failNext;
        this.failNext = null;
        cb(err);
        return;
      }
      let result: T;
      try {
        result = fn();
      } catch (err) {
        cb(err as Error);
        return;
      }
      cb(null, result);
    });
  }

  /** Next value of a named sequence: 1, 2, 3, ... */
  nextId(sequence: string, cb: Callback<number>): void {
    this.later(cb, () => {
      const n = (this.counters.get(sequence) ?? 0) + 1;
      this.counters.set(sequence, n);
      return n;
    });
  }

  get(table: string, id: string, cb: Callback<Row | undefined>): void {
    this.later(cb, () => {
      const row = this.table(table).get(id);
      return row ? { ...row } : undefined;
    });
  }

  all(table: string, filter: (row: Row) => boolean, cb: Callback<Row[]>): void {
    this.later(cb, () => [...this.table(table).values()].filter(filter).map((r) => ({ ...r })));
  }

  insert(table: string, row: Row, cb: Callback<Row>): void {
    this.later(cb, () => {
      if (this.table(table).has(row.id)) throw new Error(`duplicate id ${row.id} in ${table}`);
      this.table(table).set(row.id, { ...row });
      return { ...row };
    });
  }

  update(table: string, id: string, patch: Partial<Row>, cb: Callback<Row>): void {
    this.later(cb, () => {
      const row = this.table(table).get(id);
      if (!row) throw new Error(`no row ${id} in ${table}`);
      const updated = { ...row, ...patch, id };
      this.table(table).set(id, updated);
      return { ...updated };
    });
  }
}
