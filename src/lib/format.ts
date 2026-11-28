export const fmtNumber = (n: number, locale: string) => new Intl.NumberFormat(locale).format(n);
export const fmtMoney = (n: number, locale: string, currency = 'USD') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n);
export const fmtDate = (s: string, locale: string) => {
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(locale);
};
