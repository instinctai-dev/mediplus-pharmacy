import type Database from 'better-sqlite3';
import type { ListQuery, ListResult } from '../../shared/types';

export interface RepoConfig {
  table: string;
  /** Columns clients may write. Anything else is ignored. */
  columns: string[];
  /** Columns searched with LIKE when `search` is given. */
  searchable?: string[];
  /** Columns clients may sort/filter by (id and created_at are always allowed). */
  sortable?: string[];
  /** Columns never returned to the renderer. */
  hidden?: string[];
  /** Set updated_at on update (default true). */
  timestamps?: boolean;
  /** Per-column validation. Throw an Error with a readable message to reject. */
  validate?: (data: Record<string, unknown>, mode: 'create' | 'update') => void;
}

const ident = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Generic CRUD helper. All identifiers come from the config (never from user input), values are bound. */
export class Repository<T extends Record<string, unknown> = Record<string, unknown>> {
  constructor(private db: Database.Database, private cfg: RepoConfig) {
    for (const n of [cfg.table, ...cfg.columns, ...(cfg.searchable ?? []), ...(cfg.sortable ?? [])]) {
      if (!ident.test(n)) throw new Error(`Invalid identifier in repository config: ${n}`);
    }
  }

  private pick(data: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const c of this.cfg.columns) if (c in data) out[c] = data[c] === undefined ? null : data[c];
    return out;
  }

  private strip(row: Record<string, unknown> | undefined): T | undefined {
    if (!row) return undefined;
    for (const h of this.cfg.hidden ?? []) delete row[h];
    return row as T;
  }

  list(q: ListQuery = {}): ListResult<T> {
    const pageSize = Math.min(Math.max(Number(q.pageSize) || 10, 1), 500);
    const page = Math.max(Number(q.page) || 1, 1);
    const where: string[] = [];
    const params: unknown[] = [];
    if (q.search?.trim() && this.cfg.searchable?.length) {
      const like = `%${q.search.trim().replace(/[%_\\]/g, (m) => '\\' + m)}%`;
      where.push('(' + this.cfg.searchable.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ') + ')');
      this.cfg.searchable.forEach(() => params.push(like));
    }
    const filterable = new Set([...this.cfg.columns, ...(this.cfg.sortable ?? [])]);
    for (const [k, v] of Object.entries(q.filters ?? {})) {
      if (!filterable.has(k) || v === '' || v === undefined) continue;
      if (v === null) where.push(`${k} IS NULL`);
      else { where.push(`${k} = ?`); params.push(v); }
    }
    const sortable = new Set(['id', 'created_at', ...this.cfg.columns, ...(this.cfg.sortable ?? [])]);
    const sort = q.sort && sortable.has(q.sort) ? q.sort : 'id';
    const dir = q.dir === 'asc' ? 'ASC' : 'DESC';
    const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const total = (this.db.prepare(`SELECT COUNT(*) AS n FROM ${this.cfg.table}${w}`).get(...params) as { n: number }).n;
    const rows = this.db
      .prepare(`SELECT * FROM ${this.cfg.table}${w} ORDER BY ${sort} ${dir} LIMIT ? OFFSET ?`)
      .all(...params, pageSize, (page - 1) * pageSize) as Record<string, unknown>[];
    return { rows: rows.map((r) => this.strip(r) as T), total, page, pageSize };
  }

  get(id: number): T | undefined {
    return this.strip(this.db.prepare(`SELECT * FROM ${this.cfg.table} WHERE id = ?`).get(id) as Record<string, unknown> | undefined);
  }

  create(data: Record<string, unknown>): T {
    this.cfg.validate?.(data, 'create');
    const d = this.pick(data);
    const keys = Object.keys(d);
    const info = keys.length
      ? this.db.prepare(`INSERT INTO ${this.cfg.table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...Object.values(d))
      : this.db.prepare(`INSERT INTO ${this.cfg.table} DEFAULT VALUES`).run();
    return this.get(Number(info.lastInsertRowid)) as T;
  }

  update(id: number, data: Record<string, unknown>): T | undefined {
    this.cfg.validate?.(data, 'update');
    const d = this.pick(data);
    const keys = Object.keys(d);
    if (keys.length) {
      const set = keys.map((k) => `${k} = ?`).concat(this.cfg.timestamps === false ? [] : ["updated_at = datetime('now')"]);
      this.db.prepare(`UPDATE ${this.cfg.table} SET ${set.join(', ')} WHERE id = ?`).run(...Object.values(d), id);
    }
    return this.get(id);
  }

  remove(id: number): boolean {
    return this.db.prepare(`DELETE FROM ${this.cfg.table} WHERE id = ?`).run(id).changes > 0;
  }

  count(): number {
    return (this.db.prepare(`SELECT COUNT(*) AS n FROM ${this.cfg.table}`).get() as { n: number }).n;
  }
}
