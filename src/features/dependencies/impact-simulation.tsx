"use client";

import { useEffect, useState } from "react";
import { graphCommand } from "@/data/dependency-store";
import type { DependencyGraph } from "@/domain/dependencies/model";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";
import { ImpactExplorer } from "./impact-explorer";

export function ImpactSimulation({ apiName, original, proposed, close }: {
  apiName: string; original: SpecVersion; proposed: SpecVersion; close: () => void;
}) {
  const [result, setResult] = useState<{ graph: DependencyGraph; comparison: Comparison }>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void Promise.all([graphCommand(), import("@/domain/openapi/compare")]).then(([graph, { compareContracts }]) => {
      if (active) setResult({ graph, comparison: {
        id: "simulation", apiId: original.apiId, apiName, fromId: original.id, toId: proposed.id,
        fromVersion: original.version, toVersion: proposed.version, createdAt: new Date().toISOString(),
        changes: compareContracts(original.contract, proposed.contract),
      } });
    }).catch(() => { if (active) setError("The impact preview could not be loaded."); });
    return () => { active = false; };
  }, [apiName, original, proposed]);
  return <section className="simulation-section" aria-label="Preview impact">
    <div className="panel-heading"><h2>Preview impact · {original.version} → {proposed.version}</h2>
      <button className="button secondary" onClick={close}>Close preview</button></div>
    {error ? <p role="alert">{error}</p> : result ? <ImpactExplorer graph={result.graph} comparison={result.comparison} simulated /> :
      <p role="status">Preparing simulated impact…</p>}
  </section>;
}
