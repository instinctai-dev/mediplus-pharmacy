import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <div className="field"><label>{label}</label>{children}{error && <span className="err">{error}</span>}</div>;
}
export const TextInput = ({ label, error, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) => (
  <Field label={label} error={error}><input className="input" {...p} /></Field>
);
export const TextArea = ({ label, error, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string }) => (
  <Field label={label} error={error}><textarea className="textarea" rows={3} {...p} /></Field>
);
export const SelectInput = ({ label, error, options, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; options: { value: string; label: string }[] }) => (
  <Field label={label} error={error}>
    <select className="select" {...p}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
  </Field>
);
