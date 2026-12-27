"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { ArrowLeft, FileUp, GitCompareArrows } from "lucide-react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { formatTimestamp } from "@/components/view-parts";
import { intelligenceStore } from "@/data/intelligence-store";
import type { SpecVersion } from "@/domain/openapi/types";
import { ImpactSimulation } from "@/features/dependencies/impact-simulation";

export function ApiDetails({ apiId }: { apiId: string }) {
  const { catalog, ready, updateVersion } = useWorkspace();
  const api = catalog.apis.find((item) => item.id === apiId);
  const router = useRouter();
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ original: SpecVersion; proposed: SpecVersion }>();
  const load = useCallback(async () => {
    const records = await intelligenceStore.versions(apiId);
    records.sort((a, b) => b.importedAt.localeCompare(a.importedAt) || b.version.localeCompare(a.version, "en", { numeric: true }));
    setVersions(records);
    setFrom(records.at(-1)?.id || "");
    setTo(records[0]?.id || "");
  }, [apiId]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void intelligenceStore.versions(apiId).then((records) => {
      if (!active) return;
      records.sort((a, b) => b.importedAt.localeCompare(a.importedAt) || b.version.localeCompare(a.version, "en", { numeric: true }));
      setVersions(records); setFrom(records.at(-1)?.id || ""); setTo(records[0]?.id || "");
    }).catch(() => { if (active) setError("Version history could not be loaded."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [apiId, ready]);

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(""); setMessage("");
    if (!/\.(json|ya?ml)$/i.test(file.name)) { setError("Choose a JSON or YAML file."); return; }
    if (file.size > 5_000_000) { setError("Specification exceeds the 5 MB limit."); return; }
    try {
      setProgress("Reading file…");
      const text = await file.text();
      setProgress("Validating specification…");
      const { createSpecVersion } = await import("@/domain/openapi/import");
      const record = await createSpecVersion(text, file.name, apiId);
      const existing = await intelligenceStore.versions(apiId);
      if (existing.some((item) => item.hash === record.hash && item.version === record.version)) {
        setError("This version of the contract is already imported."); return;
      }
      setProgress("Saving version…");
      await intelligenceStore.saveVersions([record]);
      updateVersion(record);
      await load();
      setMessage("Imported " + record.version + " successfully.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import failed. Please retry.");
    } finally { setProgress(""); }
  }
  async function compare() {
    const original = versions.find((item) => item.id === from);
    const updated = versions.find((item) => item.id === to);
    if (!original || !updated || from === to || !api) return;
    setError(""); setMessage(""); setProgress("Comparing versions…");
    try {
      const { compareContracts } = await import("@/domain/openapi/compare");
      const comparison = {
        id: crypto.randomUUID(), apiId, apiName: api.name, fromId: from, toId: to,
        fromVersion: original.version, toVersion: updated.version, createdAt: new Date().toISOString(),
        changes: compareContracts(original.contract, updated.contract),
        warnings: [...new Set([
          ...(original.contract.warnings || ["Original version predates schema review notes. Reimport it for current classifications."]),
          ...(updated.contract.warnings || ["Updated version predates schema review notes. Reimport it for current classifications."]),
        ])].sort(),
      };
      await intelligenceStore.saveComparison(comparison);
      router.push("/demo/changes/" + comparison.id);
    } catch { setError("Comparison could not be saved. Your imported versions are unchanged."); }
    finally { setProgress(""); }
  }
  if (!ready || loading) return <p role="status">Loading API details…</p>;
  if (!api) return <div className="empty-inline"><strong>API not found</strong><Link href="/demo/apis" className="text-link">Back to registry</Link></div>;
  return <>
    <Link href="/demo/apis" className="text-link back-link"><ArrowLeft size={15} /> API registry</Link>
    <div className="page-heading"><div><div className="heading-line"><h1>{api.name}</h1>{(api.demonstration || apiId === "customer-example") && <span className="demo-badge">Demo API</span>}</div>
      <p>{api.provider} · {api.environment}</p></div>
      <label className={"button primary file-button" + (progress ? " disabled" : "")}><FileUp size={17} /> Import specification
        <input type="file" accept=".json,.yaml,.yml" disabled={Boolean(progress)} onChange={(event) => void importFile(event)} />
      </label>
    </div>
    {progress && <p className="inline-message" role="status">{progress}</p>}
    {message && <p className="inline-message success" role="status">{message}</p>}
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className="panel comparison-form">
      <div className="panel-heading"><div><h2>Compare versions</h2><p>Choose the original and updated contracts.</p></div></div>
      {versions.length < 2 ? <div className="empty-inline"><GitCompareArrows size={24} /><strong>Two versions are needed</strong><p>Import another specification to compare changes.</p></div> :
        <div className="compare-controls">
          {([{ label: "Original version", value: from, set: setFrom }, { label: "New version", value: to, set: setTo }]).map((field) =>
            <label className="field" key={field.label}>{field.label}
              <select value={field.value} onChange={(event) => { field.set(event.target.value); setPreview(undefined); }}>
                {versions.map((version) => <option key={version.id} value={version.id}>{version.version} · {version.filename}</option>)}
              </select>
            </label>)}
          <button className="button primary" disabled={from === to || Boolean(progress)} onClick={() => void compare()}><GitCompareArrows size={16} /> Compare versions</button>
          <button className="button secondary" disabled={from === to || Boolean(progress)} onClick={() => {
            const original = versions.find((item) => item.id === from);
            const proposed = versions.find((item) => item.id === to);
            if (original && proposed) setPreview({ original, proposed });
          }}>Preview impact</button>
        </div>}
    </section>
    {preview && <ImpactSimulation apiName={api.name} original={preview.original} proposed={preview.proposed} close={() => setPreview(undefined)} />}
    <section className="panel version-panel">
      <div className="panel-heading"><div><h2>Specification versions <span className="count-badge">{versions.length}</span></h2><p>Local import history</p></div></div>
      {versions.length ? <div className="table-scroll"><table className="api-table"><thead><tr><th>Version</th><th>Source</th><th>OpenAPI</th><th>Imported</th><th>SHA-256</th><th>Validation</th></tr></thead>
        <tbody>{versions.map((version, index) => <tr key={version.id}>
          <td><strong>{version.version}</strong> {index === 0 && <span className="count-badge">Latest</span>} {version.demonstration && <span className="count-badge">Demo</span>}</td>
          <td>{version.filename}<small className="source-title">{version.title}</small></td><td>{version.openapi}</td><td>{formatTimestamp(version.importedAt)}</td>
          <td><code title={version.hash}>{version.hash.slice(0, 12)}</code></td>
          <td><span className="status-badge healthy">{version.validation}</span></td>
        </tr>)}</tbody></table></div> : <div className="empty-inline"><strong>No specifications imported</strong><p>Import an OpenAPI 3.0 or 3.1 JSON or YAML file up to 5 MB.</p></div>}
    </section>
  </>;
}
