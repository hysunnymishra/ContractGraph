import { openDatabase, intelligenceStore } from "./intelligence-store";
import { applyGraphCommand, apiNodeId, emptyGraph, endpointNodeId, type DependencyGraph, type DependencyNode, type GraphCommand } from "@/domain/dependencies/model";
import type { ApiRecord } from "@/domain/catalog";

export async function graphCommand(command?: GraphCommand): Promise<DependencyGraph> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("dependencyGraph", command ? "readwrite" : "readonly");
    const store = transaction.objectStore("dependencyGraph");
    const request = store.get("workspace");
    let result = emptyGraph();
    let failure: Error | undefined;
    request.onsuccess = () => {
      try {
        result = (request.result as DependencyGraph | undefined) || emptyGraph();
        if (command) { result = applyGraphCommand(result, command); store.put(result, "workspace"); }
      } catch (cause) {
        failure = cause instanceof Error ? cause : new Error("Dependency could not be saved.");
        transaction.abort();
      }
    };
    transaction.oncomplete = () => { db.close(); resolve(result); };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(failure || new Error("Dependency storage could not be updated.")); };
  });
}

export async function syncCatalogGraph(apis: ApiRecord[]): Promise<DependencyGraph> {
  const versions = await intelligenceStore.versions();
  const nodes: DependencyNode[] = [];
  for (const api of apis) {
    nodes.push({ id: apiNodeId(api.id), type: "API", label: api.name, description: api.provider, apiId: api.id,
      createdAt: api.updatedAt, updatedAt: api.updatedAt, demonstration: api.id === "customer-example" || api.id === "demo-orders" });
    for (const version of versions.filter((item) => item.apiId === api.id)) {
      for (const fact of version.contract.facts.filter((item) => item.kind === "operation")) {
        nodes.push({ id: endpointNodeId(api.id, fact.method, fact.path), type: "ENDPOINT",
          label: fact.method.toUpperCase() + " " + fact.path, description: api.name,
          apiId: api.id, path: fact.path, method: fact.method, createdAt: version.importedAt,
          updatedAt: version.importedAt, demonstration: version.demonstration });
      }
    }
  }
  return graphCommand({ type: "sync", nodes });
}
