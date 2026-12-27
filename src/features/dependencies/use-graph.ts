"use client";

import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { graphCommand, syncCatalogGraph } from "@/data/dependency-store";
import { emptyGraph, type GraphCommand } from "@/domain/dependencies/model";

export function useDependencyGraph() {
  const { catalog, ready } = useWorkspace();
  const [graph, setGraph] = useState(emptyGraph);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void syncCatalogGraph(catalog.apis).then((next) => { if (active) setGraph(next); })
      .catch(() => { if (active) setError("Dependency data could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [catalog.apis, ready]);
  const run = useCallback(async (command: GraphCommand) => {
    const next = await graphCommand(command);
    setGraph(next);
    setError("");
    return next;
  }, []);
  return { graph, loading: !ready || loading, error, setError, run };
}
