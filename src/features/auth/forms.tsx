"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { login, signup, resend, forgot, reset, onboard } from "./actions";
import type { FormState } from "./validation";

type Field = { name: string; label: string; type?: string; autoComplete?: string; hint?: string; placeholder?: string };
const email: Field = { name: "email", label: "Email address", type: "email", autoComplete: "email" };
const password: Field = { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "Use 8–72 characters." };
const confirm: Field = { name: "confirm", label: "Confirm password", type: "password", autoComplete: "new-password" };
const definitions = {
  login: { action: login, fields: [email, { ...password, autoComplete: "current-password", hint: undefined }], button: "Sign in" },
  signup: { action: signup, fields: [{ name: "name", label: "Full name", autoComplete: "name" },email,password,confirm], button: "Create account" },
  resend: { action: resend, fields: [email], button: "Resend confirmation" },
  forgot: { action: forgot, fields: [email], button: "Send recovery email" },
  reset: { action: reset, fields: [password,confirm], button: "Update password" },
  onboard: { action: onboard, fields: [
    { name: "organization", label: "Organization name", autoComplete: "organization", placeholder: "Acme Engineering" },
    { name: "workspace", label: "Workspace name", placeholder: "Production Integrations" },
  ], button: "Create workspace" },
} satisfies Record<string, { action: (state: FormState, form: FormData) => Promise<FormState>; fields: Field[]; button: string }>;

function InputField({ field, error }: { field: Field; error?: string }) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const secret = field.type === "password";
  return <div className="auth-field">
    <label htmlFor={"auth-"+field.name}>{field.label}</label>
    <div className="auth-input-wrap">
      <input id={"auth-"+field.name} name={field.name} type={secret && visible ? "text" : field.type || "text"}
        value={secret ? undefined : value} onChange={secret ? undefined : event => setValue(event.target.value)}
        placeholder={field.placeholder} autoComplete={field.autoComplete} required aria-invalid={!!error}
        aria-describedby={error || field.hint ? "help-"+field.name : undefined} />
      {secret && <button type="button" className="visibility-toggle" aria-label={visible ? "Hide "+field.label : "Show "+field.label}
        aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
    </div>
    {(error || field.hint) && <small id={"help-"+field.name} className={error ? "field-error" : ""}>{error || field.hint}</small>}
  </div>;
}

export function AuthForm({ kind }: { kind: keyof typeof definitions }) {
  const definition = definitions[kind];
  const submitting = useRef(false);
  const [waiting, setWaiting] = useState(false);
  const [state, action, pending] = useActionState(async (previous: FormState, form: FormData) => {
    try {
      const result = await definition.action(previous, form);
      setWaiting((result.retryAt ?? 0) > Date.now());
      return result;
    }
    finally { submitting.current = false; }
  }, {});
  useEffect(() => {
    const remaining = (state.retryAt ?? 0) - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setWaiting(false), remaining);
    return () => window.clearTimeout(timer);
  }, [state.retryAt]);
  return <form action={action} className="auth-form" onSubmit={event => {
    if (submitting.current || waiting) { event.preventDefault(); return; }
    submitting.current = true;
  }}>
    {definition.fields.map((field: Field) => <InputField key={field.name} field={field} error={state.fields?.[field.name]} />)}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {waiting && state.retryAt && <p role="status">You can try again after {new Date(state.retryAt).toLocaleString()}.</p>}
    {state.success && <p className="form-success" role="status">{state.success}</p>}
    <button className="button primary auth-submit" disabled={pending || waiting}>
      {pending ? "Please wait…" : definition.button}
    </button>
  </form>;
}
