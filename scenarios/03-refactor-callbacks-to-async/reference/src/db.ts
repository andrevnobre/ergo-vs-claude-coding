export type Row = { id: string; [key: string]: unknown };

export class Db {
  private tables = new Map<string, Map<string, Row>>();
  private counters = new Map<string, number>();
  failNext: Error | null = null;

  private table(name: string): Map<string, Row> {
    let t = this.tables.get(name);
    if (!t) this.tables.set(name, (t = new Map()));
    return t;
  }

  private later<T>(fn: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
      setImmediate(() => {
        if (this.failNext) {
          const err = this.failNext;
          this.failNext = null;
          return reject(err);
        }
        try { resolve(fn()); } catch (err) { reject(err); }
      });
    });
  }

  nextId(sequence: string): Promise<number> {
    return this.later(() => {
      const n = (this.counters.get(sequence) ?? 0) + 1;
      this.counters.set(sequence, n);
      return n;
    });
  }

  get(table: string, id: string): Promise<Row | undefined> {
    return this.later(() => {
      const row = this.table(table).get(id);
      return row ? { ...row } : undefined;
    });
  }

  all(table: string, filter: (row: Row) => boolean): Promise<Row[]> {
    return this.later(() => [...this.table(table).values()].filter(filter).map((r) => ({ ...r })));
  }

  insert(table: string, row: Row): Promise<Row> {
    return this.later(() => {
      if (this.table(table).has(row.id)) throw new Error(`duplicate id ${row.id} in ${table}`);
      this.table(table).set(row.id, { ...row });
      return { ...row };
    });
  }

  update(table: string, id: string, patch: Partial<Row>): Promise<Row> {
    return this.later(() => {
      const row = this.table(table).get(id);
      if (!row) throw new Error(`no row ${id} in ${table}`);
      const updated = { ...row, ...patch, id };
      this.table(table).set(id, updated);
      return { ...updated };
    });
  }
}
