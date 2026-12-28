"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { emptyCatalog } from "@/data/demo";
import { loadCatalog, saveCatalog, subscribeToCatalog } from "@/data/local-catalog";
import { apiSchema, type ApiInput, type CatalogState } from "@/domain/catalog";
import { intelligenceStore } from "@/data/intelligence-store";
import { customerSamples } from "@/data/customer-samples";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";
import { demoOrdersId, demoOrdersSpecs } from "@/data/orders-demo";
import { paymentDemoId, paymentSpecs } from "@/data/payments-demo";

type WorkspaceContext = {
  catalog: CatalogState;
  ready: boolean;
  error: string | null;
  addApi: (input: ApiInput, fileName?: string, version?: string) => boolean;
  modal: "add" | "search" | null;
  setModal: (modal: "add" | "search" | null) => void;
  notice: string | null;
  dismissNotice: () => void;
  clearDemo: () => Promise<void>;
  registerExample: () => Promise<void>;
  registerOrdersExample: () => Promise<void>;
  registerPaymentsExample: () => Promise<SpecVersion>;
  updateVersion: (version: SpecVersion) => void;
  saveAnalysis: (versions: SpecVersion[], comparison: Comparison) => Promise<void>;
};
const Context = createContext<WorkspaceContext | null>(null);
type Snapshot = { catalog: CatalogState; ready: boolean; error: string | null };
const serverSnapshot: Snapshot = { catalog: emptyCatalog, ready: false, error: null };
let snapshot: Snapshot | undefined;
const listeners = new Set<() => void>();

function readSnapshot(): Snapshot {
  if (!snapshot) {
    try { snapshot = { catalog: loadCatalog(), ready: true, error: null }; }
    catch { snapshot = { catalog: emptyCatalog, ready: true, error: "Local workspace data could not be read. Export or review browser storage before resetting it." }; }
  }
  return snapshot;
}
function notify() { listeners.forEach((listener) => listener()); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  const unsubscribe = subscribeToCatalog(() => { snapshot = undefined; notify(); });
  return () => { listeners.delete(listener); unsubscribe(); };
}
function persist(catalog: CatalogState) {
  try {
    saveCatalog(catalog);
    snapshot = { catalog, ready: true, error: null };
    notify();
    return true;
  } catch {
    snapshot = { ...readSnapshot(), error: "Unable to save to browser storage. Check your browser storage settings." };
    notify();
    return false;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { catalog, ready, error } = useSyncExternalStore(subscribe, readSnapshot, () => serverSnapshot);
  const [modal, setModal] = useState<WorkspaceContext["modal"]>(null);
  const [notice, setNotice] = useState<string | null>(null);
  function addApi(input: ApiInput, fileName?: string, version?: string) {
    const parsed = apiSchema.safeParse(input);
    if (!parsed.success || !ready || error) return false;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const record = { ...parsed.data, id, version: version || "Unversioned", updatedAt: now, status: "Unassessed" as const, monitored: false, specFileName: fileName };
    const latest = readSnapshot().catalog;
    const saved = persist({
      ...latest,
      apis: [record, ...latest.apis],
      activity: [{ id: crypto.randomUUID(), apiId: id, apiName: record.name, kind: "API added", detail: "API registered in local workspace", createdAt: now }, ...latest.activity],
    });
    if (saved) setNotice("API added to the local workspace.");
    return saved;
  }
  async function clearDemo() {
    await intelligenceStore.clear();
    if (persist({ apis: [], activity: [], demonstration: false })) setNotice("Local workspace cleared.");
  }
  async function registerExample() {
    const latest = readSnapshot().catalog;
    if (latest.apis.some((api) => api.id === "customer-example")) return;
    const id = "customer-example";
    const { createSpecVersion } = await import("@/domain/openapi/import");
    const versions = await Promise.all(customerSamples.map((sample) => createSpecVersion(sample.text, sample.filename, id, true)));
    await intelligenceStore.saveVersions(versions);
    const now = new Date().toISOString();
    if (!persist({
      ...latest, demonstration: true,
      apis: [{ id, name: "Example Customer API", provider: "Example", baseUrl: "https://example.com/customers",
        environment: "Development", version: versions[1].version, updatedAt: now, status: "Unassessed", demonstration: true }, ...latest.apis],
      activity: [{ id: crypto.randomUUID(), apiId: id, apiName: "Example Customer API", kind: "API added", detail: "Demonstration specifications imported", createdAt: now }, ...latest.activity],
    })) throw new Error("The example workspace could not be saved.");
    setNotice("Example API and its two versions are ready.");
  }
  function updateVersion(version: SpecVersion) {
    const latest = readSnapshot().catalog;
    persist({ ...latest,
      apis: latest.apis.map((api) => api.id === version.apiId ? { ...api, version: version.version, updatedAt: version.importedAt } : api),
      activity: [{ id: crypto.randomUUID(), apiId: version.apiId, apiName: latest.apis.find((api) => api.id === version.apiId)?.name || "API",
        kind: "Schema updated", detail: "Imported specification " + version.version, createdAt: version.importedAt }, ...latest.activity],
    });
  }
  async function saveAnalysis(versions: SpecVersion[], comparison: Comparison) {
    if (!ready || error || versions.length !== 2) throw new Error("Browser storage is unavailable.");
    await intelligenceStore.saveAnalysis(versions, comparison);
    const latest = readSnapshot().catalog;
    const now = new Date().toISOString();
    const existing = latest.apis.find(api => api.id === comparison.apiId);
    const updated = existing
      ? { ...existing, version: versions[1].version, updatedAt: now }
      : { id: comparison.apiId, name: comparison.apiName, provider: "Local import",
          baseUrl: "", environment: "Development" as const, version: versions[1].version,
          updatedAt: now, status: "Unassessed" as const };
    const apis = existing ? latest.apis.map(api => api.id === comparison.apiId ? updated : api) : [updated, ...latest.apis];
    if (!persist({ ...latest, apis,
      activity: [{ id: crypto.randomUUID(), apiId: comparison.apiId, apiName: comparison.apiName,
        kind: "Schema updated", detail: "Compared two local specifications", createdAt: now }, ...latest.activity] }))
      throw new Error("The catalog could not be saved. The comparison may still be available in change history.");
  }
  async function registerOrdersExample() {
    if (readSnapshot().catalog.apis.some((api) => api.id === demoOrdersId)) return;
    const { createSpecVersion } = await import("@/domain/openapi/import");
    const { compareContracts } = await import("@/domain/openapi/compare");
    const versions = [];
    for (const [index, text] of demoOrdersSpecs.entries())
      versions.push(await createSpecVersion(text, "fictional-orders-v" + (index + 1) + ".json", demoOrdersId, true));
    await intelligenceStore.saveVersions(versions);
    await intelligenceStore.saveComparison({
      id: "demo-orders-comparison", apiId: demoOrdersId, apiName: "Orders API",
      fromId: versions[0].id, toId: versions[1].id, fromVersion: versions[0].version, toVersion: versions[1].version,
      createdAt: new Date().toISOString(), changes: compareContracts(versions[0].contract, versions[1].contract),
      warnings: [...new Set(versions.flatMap((version) => version.contract.warnings || []))],
    });
    const latest = readSnapshot().catalog;
    const now = new Date().toISOString();
    if (!persist({ ...latest, demonstration: true, apis: [{
      id: demoOrdersId, name: "Orders API", provider: "Fictional example", baseUrl: "https://example.com/orders",
      environment: "Development", version: versions[1].version, status: "Unassessed", demonstration: true, updatedAt: now,
    }, ...latest.apis] })) throw new Error("The example API could not be saved.");
  }
  async function registerPaymentsExample() {
    const existing = (await intelligenceStore.versions(paymentDemoId)).find((item) => item.version === "1.0.0");
    if (existing && readSnapshot().catalog.apis.some((api) => api.id === paymentDemoId)) return existing;
    const { createSpecVersion } = await import("@/domain/openapi/import");
    const { compareContracts } = await import("@/domain/openapi/compare");
    const versions = await Promise.all(paymentSpecs.map((text, index) => createSpecVersion(text, "fictional-payments-" + index + ".json", paymentDemoId, true)));
    await intelligenceStore.saveVersions(versions);
    await intelligenceStore.saveComparison({
      id: "contractgraph-demo-payments-comparison", apiId: paymentDemoId, apiName: "Payment Processing API",
      fromId: versions[0].id, toId: versions[1].id, fromVersion: versions[0].version, toVersion: versions[1].version,
      createdAt: new Date().toISOString(), changes: compareContracts(versions[0].contract, versions[1].contract),
    });
    const latest = readSnapshot().catalog;
    if (!persist({ ...latest, demonstration: true, activity: [{
      id: crypto.randomUUID(), apiId: paymentDemoId, apiName: "Payment Processing API",
      kind: "Breaking change", detail: "Fictional response property removed", createdAt: new Date().toISOString(),
    }, ...latest.activity], apis: [{ id: paymentDemoId, name: "Payment Processing API",
      provider: "Fictional example", baseUrl: "https://example.com/payments", environment: "Development",
      version: "2.0.0", status: "Unassessed", demonstration: true, updatedAt: new Date().toISOString() }, ...latest.apis.filter((api) => api.id !== paymentDemoId)] }))
      throw new Error("The fictional example could not be saved.");
    return versions[0];
  }
  return <Context.Provider value={{ catalog, ready, error, addApi, modal, setModal, clearDemo, registerExample, registerOrdersExample, registerPaymentsExample, updateVersion, saveAnalysis, notice, dismissNotice: () => setNotice(null) }}>{children}</Context.Provider>;
}

export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("WorkspaceProvider is required");
  return context;
}
