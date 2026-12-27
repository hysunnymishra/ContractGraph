import { createSpecVersion } from "./import";
import { compareContracts } from "./compare";

self.onmessage = async (event: MessageEvent<{ apiId: string; original: { text: string; name: string }; updated: { text: string; name: string } }>) => {
  try {
    const { apiId, original, updated } = event.data;
    const before = await createSpecVersion(original.text, original.name, apiId);
    const after = await createSpecVersion(updated.text, updated.name, apiId);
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
