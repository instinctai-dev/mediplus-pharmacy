import type { ReactNode } from 'react';
export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`badge ${tone === 'neutral' ? '' : tone}`}>{children}</span>
);
