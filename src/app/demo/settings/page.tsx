"use client";

import { useState } from "react";
import { Boxes } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { PageHeading } from "@/components/view-parts";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { intelligenceStore, regressionStore } from "@/data/intelligence-store";
import { graphCommand } from "@/data/dependency-store";

export default function SettingsPage() {
  const { catalog, clearDemo } = useWorkspace();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  async function clearWorkspace() {
    try { await clearDemo(); setConfirm(false); setError(""); }
    catch { setError("Local data could not be cleared. Please retry."); }
  }
  async function backup() {
    setError("");
    try {
      const [versions, comparisons, graph, plans] = await Promise.all([
        intelligenceStore.versions(), intelligenceStore.comparisons(), graphCommand(), regressionStore.list(),
      ]);
      const blob = new Blob([JSON.stringify({ formatVersion: 1, exportedAt: new Date().toISOString(), catalog, versions, comparisons, graph, plans }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = "contractgraph-workspace.json"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError("Workspace data export could not be exported. Your data was not cleared."); }
  }
  return <>
    <PageHeading title="Settings" description="Manage your local workspace preferences." />
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className="panel settings-panel">
      <div className="panel-heading"><div><h2>Workspace settings</h2><p>Browser-local workspace</p></div></div>
      <div className="settings-row"><span className="workspace-icon"><Boxes size={18} /></span><div><strong>ContractGraph local workspace</strong><p>Workspace name</p></div></div>
      <div className="settings-row"><div><strong>Browser data</strong><p>{catalog.apis.length} APIs stored in this browser. Clearing removes all local entries.</p></div>
        <button className="button secondary" onClick={() => setConfirm(true)}>Clear workspace</button></div>
      <div className="settings-row"><div><strong>Workspace data export</strong><p>Download local records as JSON. The export may contain sensitive contract information. Restoration is not available yet.</p></div>
        <button className="button secondary" onClick={() => void backup()}>Export workspace data</button></div>
    </section>
    {confirm && <Dialog title="Clear local workspace?" description="This removes API entries, comparisons and dependency data saved in this browser." onClose={() => setConfirm(false)}>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setConfirm(false)}>Cancel</button>
        <button className="button primary" onClick={() => void clearWorkspace()}>Clear workspace</button></div>
    </Dialog>}
  </>;
}
