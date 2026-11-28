import type { Role } from '../shared/types';
import type { RepoConfig } from './db/repository';

export interface EntityDef extends RepoConfig {
  /** Roles allowed per action. Anything missing is denied. */
  access: { read: Role[]; write: Role[]; delete: Role[] };
}

/**
 * Entity registry. Every table the renderer may touch through the generic db:* IPC channels
 * must be registered here. MediPlus uses dedicated pharmacy:* channels (electron/pharmacy) for its domain tables, so nothing is registered here. Auth tables (users) are NOT
 * exposed this way; they have dedicated, admin-only channels.
 */
export const entities: Record<string, EntityDef> = {
};
