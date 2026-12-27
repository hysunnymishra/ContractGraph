import { createSpecVersion } from "./import";
import { compareContracts } from "./compare";
import type { SpecVersion } from "./types";

self.onmessage = async (event: MessageEvent<
  { kind: "preview"; text: string; name: string } |
  { kind: "compare"; apiId: string; original: SpecVersion; updated: SpecVersion }
>) => {
  try {
    if (event.data.kind === "preview") {
      self.postMessage({ preview: await createSpecVersion(event.data.text, event.data.name, "preview") });
      return;
    }
    const { apiId, original, updated } = event.data;
    const before = { ...original, apiId };
    const after = { ...updated, apiId };
    const comparison = { id: crypto.randomUUID(), apiId, apiName: before.title, fromId: before.id, toId: after.id,
      fromVersion: before.version, toVersion: after.version, createdAt: new Date().toISOString(),
      changes: compareContracts(before.contract, after.contract),
      warnings: [...new Set([...(before.contract.warnings || []), ...(after.contract.warnings || [])])] };
    self.postMessage({ versions: [before, after], comparison });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "Analysis failed." });
  }
};
self.postMessage({ ready: true });
