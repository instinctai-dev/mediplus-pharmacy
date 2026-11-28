import type { CSSProperties, ReactNode } from 'react';

const P = (d: string) => <path d={d} />;
const paths: Record<string, ReactNode> = {
  cart: <>{P('M2.5 3.5h2.2l2.1 10.2a1.2 1.2 0 0 0 1.2.9h8.6a1.2 1.2 0 0 0 1.2-.9l1.5-7.2H6')}<circle cx="9.5" cy="19" r="1.4" /><circle cx="17" cy="19" r="1.4" /></>,
  sales: <>{P('M5 7h14l-1 13H6L5 7Z')}{P('M9 7V6a3 3 0 0 1 6 0v1')}</>,
  products: <>{P('M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9Z')}{P('M8 9V6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3')}{P('M12 12.5v4M10 14.5h4')}</>,
  inventory: <>{P('M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z')}{P('M3.5 7.5 12 12l8.5-4.5M12 12v9')}</>,
  customers: <><circle cx="12" cy="8" r="3.5" />{P('M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6')}</>,
  prescriptions: <>{P('M6 3h9l4 4v14H6V3Z')}{P('M14 3v5h5M9 13h6M9 17h6M9 9h2')}</>,
  suppliers: <>{P('M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7')}<circle cx="7" cy="17.5" r="1.7" /><circle cx="17" cy="17.5" r="1.7" /></>,
  reports: <>{P('M4 20V10M10 20V4M16 20v-7M21 20H3')}</>,
  settings: <><circle cx="12" cy="12" r="3" />{P('M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.4.9a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.4-.9a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4.9 2-3.4-2-1.5Z')}</>,
  users: <><circle cx="9" cy="8" r="3.2" />{P('M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.8c2 .6 3.5 2.3 3.5 5.2')}</>,
  calendar: <>{P('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4')}</>,
  search: <><circle cx="11" cy="11" r="6.5" />{P('m20 20-4.2-4.2')}</>,
  barcode: <>{P('M3 5v14M6 5v14M10 5v14M13 5v14M17 5v14M20 5v14')}</>,
  bell: <>{P('M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z')}{P('M10 20.5a2 2 0 0 0 4 0')}</>,
  chevron: <>{P('m6 9 6 6 6-6')}</>,
  chevronRight: <>{P('m9 6 6 6-6 6')}</>,
  plus: <>{P('M12 5v14M5 12h14')}</>,
  minus: <>{P('M5 12h14')}</>,
  trash: <>{P('M4 7h16M10 3h4M6 7l1 13h10l1-13M10 11v6M14 11v6')}</>,
  edit: <>{P('M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4')}</>,
  x: <>{P('M6 6l12 12M18 6 6 18')}</>,
  cash: <>{P('M3 7h18v10H3z')}<circle cx="12" cy="12" r="2.5" />{P('M6 10v4M18 10v4')}</>,
  card: <>{P('M3 6h18v12H3zM3 10h18M7 15h4')}</>,
  wallet: <>{P('M4 7h14a2 2 0 0 1 2 2v9H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11')}<circle cx="16" cy="13.5" r="1.1" /></>,
  check: <>{P('M4.5 12.5 9.5 17.5 19.5 6.5')}</>,
  checkCircle: <><circle cx="12" cy="12" r="9" />{P('m8 12.3 2.8 2.8L16 9.5')}</>,
  clock: <><circle cx="12" cy="12" r="9" />{P('M12 7v5l3 2')}</>,
  alert: <>{P('M12 3.5 2.8 19.5h18.4L12 3.5ZM12 10v4.5M12 17.2v.1')}</>,
  qr: <>{P('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 18h2M18 18h2v2h-4')}</>,
  download: <>{P('M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14')}</>,
  upload: <>{P('M12 16V5M7.5 9 12 4.5 16.5 9M5 20h14')}</>,
  print: <>{P('M7 9V4h10v5M7 17H4.5V10h15v7H17M7 14h10v6H7z')}</>,
  eye: <>{P('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z')}<circle cx="12" cy="12" r="2.8" /></>,
  refresh: <>{P('M20 11a8 8 0 0 0-14.5-3.5M4 4v4h4M4 13a8 8 0 0 0 14.5 3.5M20 20v-4h-4')}</>,
  logout: <>{P('M10 4H5v16h5M15 8l4 4-4 4M19 12H9')}</>,
  user: <><circle cx="12" cy="8" r="3.8" />{P('M4.5 20.5c0-4 3.3-6.5 7.5-6.5s7.5 2.5 7.5 6.5')}</>,
  pill: <>{P('m10.5 3.8 9.7 9.7a4 4 0 0 1-5.7 5.7L4.8 9.5a4 4 0 0 1 5.7-5.7ZM8 7.8l7.8 7.8')}</>,
  stethoscope: <>{P('M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2')}<circle cx="20" cy="11" r="2" /></>,
  filter: <>{P('M3.5 5h17l-6.5 8v6l-4-2v-4l-6.5-8Z')}</>,
  list: <>{P('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01')}</>,
  shield: <>{P('M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6L12 3Z')}{P('M12 9v6M9 12h6')}</>,
  phone: <>{P('M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z')}</>,
  mail: <>{P('M3 6h18v12H3zM3 7l9 6.5L21 7')}</>,
  box: <>{P('M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z')}</>,
  dollar: <>{P('M12 3v18M16.5 7.5C15.5 6.3 14 5.8 12 5.8c-2.5 0-4 1.1-4 2.9 0 4.2 8.5 2.1 8.5 6.4 0 1.9-1.7 3.1-4.5 3.1-2.1 0-3.7-.6-4.8-1.9')}</>,
  trend: <>{P('M3 17 9 11l4 4 8-8M15 7h6v6')}</>,
  arrowUp: <>{P('M12 19V5M6 11l6-6 6 6')}</>,
  arrowDown: <>{P('M12 5v14M6 13l6 6 6-6')}</>,
  close: <>{P('M6 6l12 12M18 6 6 18')}</>
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, style, className }: { name: IconName; size?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
