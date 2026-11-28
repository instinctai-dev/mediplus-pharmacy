import type { ReactNode } from 'react';
export const StatCard = ({ label, value, icon, tone = 'primary' }: { label: string; value: ReactNode; icon?: ReactNode; tone?: 'primary' | 'success' | 'warning' | 'danger' }) => (
  <div className="card stat">
    <div className={`ico ${tone}`}>{icon ?? '◆'}</div>
    <div><div className="label">{label}</div><div className="value">{value}</div></div>
  </div>
);
