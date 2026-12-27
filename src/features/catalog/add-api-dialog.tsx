"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { apiSchema, environments, type ApiInput } from "@/domain/catalog";
import { useWorkspace } from "@/features/catalog/workspace-provider";

export function AddApiDialog() {
  const { addApi, setModal, error } = useWorkspace();
  const [form, setForm] = useState<ApiInput>({ name: "", provider: "", baseUrl: "", environment: "Production", specUrl: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  function update(key: keyof ApiInput, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: "" }));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = apiSchema.safeParse(form);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setErrors({});
    if (addApi(result.data)) setModal(null);
  }
  return <Dialog title="Add an API" description="Register an API in this browser’s demonstration workspace." onClose={() => setModal(null)}>
    <form onSubmit={submit} noValidate className="api-form">
      {(["name", "provider", "baseUrl"] as const).map((key) => <label className="field" key={key}>
        {{ name: "API name", provider: "Provider", baseUrl: "Base URL" }[key]}
        <input value={form[key]} onChange={(event) => update(key, event.target.value)}
          placeholder={{ name: "Payments API", provider: "Acme", baseUrl: "https://api.example.com" }[key]}
          aria-invalid={Boolean(errors[key])} />
        {errors[key] && <span className="field-error">{errors[key]}</span>}
      </label>)}
      <label className="field">Environment
        <select value={form.environment} onChange={(event) => update("environment", event.target.value)}>
          {environments.map((environment) => <option key={environment}>{environment}</option>)}
        </select>
      </label>
      <label className="field">OpenAPI specification URL <span className="optional">Optional</span>
        <input value={form.specUrl} onChange={(event) => update("specUrl", event.target.value)} placeholder="https://api.example.com/openapi.json" aria-invalid={Boolean(errors.specUrl)} />
        {errors.specUrl && <span className="field-error">{errors.specUrl}</span>}
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <p className="form-note">URLs are stored as references. Import specification files from the API details page after registration.</p>
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={() => setModal(null)}>Cancel</button>
        <button className="button primary" type="submit">Add API</button></div>
    </form>
  </Dialog>;
}
