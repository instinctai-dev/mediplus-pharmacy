import type { IpcResult, ListQuery, ListResult } from '../../shared/types';

declare global {
  interface Window { api: { invoke: (channel: string, payload?: unknown) => Promise<unknown> } }
}

export class ApiError extends Error { constructor(msg: string, public code?: string) { super(msg); } }

/** Calls the main process. Unwraps the result envelope and throws ApiError on failure. */
export async function call<T = unknown>(channel: string, payload?: unknown): Promise<T> {
  const r = (await window.api.invoke(channel, payload)) as IpcResult<T>;
  if (!r.ok) throw new ApiError(r.error, r.code);
  return r.data;
}

/** Typed helpers for the generic CRUD channels. */
export const entity = <T extends Record<string, unknown> = Record<string, unknown>>(name: string) => ({
  list: (query?: ListQuery) => call<ListResult<T>>('db:list', { entity: name, query }),
  get: (id: number) => call<T | null>('db:get', { entity: name, id }),
  create: (data: Partial<T>) => call<T>('db:create', { entity: name, data }),
  update: (id: number, data: Partial<T>) => call<T | null>('db:update', { entity: name, id, data }),
  remove: (id: number) => call<boolean>('db:remove', { entity: name, id }),
  import: () => call<{ file: string; imported: number } | null>('db:import', { entity: name }),
  /** Fetches every row matching the query (used by export). */
  async all(query: ListQuery = {}): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1; ; page++) {
      const r = await call<ListResult<T>>('db:list', { entity: name, query: { ...query, page, pageSize: 500 } });
      out.push(...r.rows);
      if (out.length >= r.total || r.rows.length === 0) return out;
    }
  }
});
