"use client";

import { useState } from "react";
import { Boxes } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { PageHeading } from "@/components/view-parts";
import { useWorkspace } from "@/features/catalog/workspace-provider";

export default function SettingsPage() {
  const { catalog, clearDemo } = useWorkspace();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  async function clearWorkspace() {
    try { await clearDemo(); setConfirm(false); setError(""); }
    catch { setError("Local data could not be cleared. Please retry."); }
  }
  return <>
    <PageHeading title="Settings" description="Manage your local workspace preferences." />
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className="panel settings-panel">
      <div className="panel-heading"><div><h2>Workspace settings</h2><p>Local demonstration workspace</p></div></div>
      <div className="settings-row"><span className="workspace-icon"><Boxes size={18} /></span><div><strong>Acme Engineering</strong><p>Workspace name</p></div></div>
      <div className="settings-row"><div><strong>Browser data</strong><p>{catalog.apis.length} APIs stored in this browser. Clearing removes all local entries.</p></div>
        <button className="button secondary" onClick={() => setConfirm(true)}>Clear workspace</button></div>
    </section>
    {confirm && <Dialog title="Clear local workspace?" description="This removes API entries, comparisons and dependency data saved in this browser." onClose={() => setConfirm(false)}>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setConfirm(false)}>Cancel</button>
        <button className="button primary" onClick={() => void clearWorkspace()}>Clear workspace</button></div>
    </Dialog>}
  </>;
}
