import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

export interface ToastItem { id: number; kind: 'success' | 'error' | 'info'; text: string; at: number }
interface ToastCtx { push: (text: string, kind?: ToastItem['kind']) => void; history: ToastItem[]; clearHistory: () => void }
const Ctx = createContext<ToastCtx>(null as never);
let seq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ToastItem[]>([]);
  const [history, setHistory] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, kind: ToastItem['kind'] = 'info') => {
    const item = { id: ++seq, kind, text, at: Date.now() };
    setActive((a) => [...a, item]);
    setHistory((h) => [item, ...h].slice(0, 30));
    setTimeout(() => setActive((a) => a.filter((x) => x.id !== item.id)), kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <Ctx.Provider value={{ push, history, clearHistory: () => setHistory([]) }}>
      {children}
      <div className="toasts" role="status">{active.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
