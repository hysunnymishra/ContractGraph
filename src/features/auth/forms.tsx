"use client";

import { useActionState, useEffect, useState } from "react";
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
  const [state, action, pending] = useActionState(definition.action, {});
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (kind !== "resend" || !state.success) return;
    const end = Date.now()+60000;
    const timer = window.setInterval(() => setCooldown(Math.max(0, Math.ceil((end-Date.now())/1000))), 1000);
    return () => window.clearInterval(timer);
  }, [kind, state]);
  return <form action={action} className="auth-form">
    {definition.fields.map((field: Field) => <InputField key={field.name} field={field} error={state.fields?.[field.name]} />)}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.success && <p className="form-success" role="status">{state.success}</p>}
    <button className="button primary auth-submit" disabled={pending || cooldown > 0}>
      {pending ? "Please wait…" : cooldown > 0 ? "Resend in "+cooldown+"s" : definition.button}
    </button>
  </form>;
}
