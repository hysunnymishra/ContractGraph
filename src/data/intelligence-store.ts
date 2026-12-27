import type { RegressionTestPlan } from "@/domain/regression/model";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";

type StoreName = "versions" | "comparisons";
const databaseName = "contractgraph-intelligence";

export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 4);
    request.onupgradeneeded = (event) => {
      for (const name of ["versions", "comparisons"] as const) {
        if (request.result.objectStoreNames.contains(name)) continue;
        const store = request.result.createObjectStore(name, { keyPath: "id" });
        store.createIndex("apiId", "apiId");
      }
      if (!request.result.objectStoreNames.contains("dependencyGraph")) request.result.createObjectStore("dependencyGraph");
      if (!request.result.objectStoreNames.contains("regressionPlans")) request.result.createObjectStore("regressionPlans", { keyPath: "id" });
      if (event.oldVersion === 2 && request.transaction) {
        const store = request.transaction.objectStore("dependencyGraph");
        const graph = store.get("workspace");
        graph.onsuccess = () => {
          if (!graph.result) return;
          const existing = graph.result;
          if (Array.isArray(existing.nodes)) {
            existing.nodes = existing.nodes.map((node: { criticality?: string }) => ({ ...node, criticality: node.criticality || "UNSPECIFIED" }));
            store.put(existing, "workspace");
          }
        };
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(new Error("Browser database could not be opened."));
    request.onblocked = () => reject(new Error("Close other workspace tabs and retry."));
  });
}
async function read<T>(name: StoreName, apiId?: string): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(name, "readonly");
    const store = transaction.objectStore(name);
    const request = apiId ? store.index("apiId").getAll(apiId) : store.getAll();
    let result: T[] = [];
    request.onsuccess = () => { result = request.result as T[]; };
    transaction.oncomplete = () => { db.close(); resolve(result); };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(new Error("Browser data could not be read.")); };
  });
}
async function write(name: StoreName, records: (SpecVersion | Comparison)[]) {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(name, "readwrite");
    for (const record of records) transaction.objectStore(name).put(record);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(new Error("Browser data could not be saved. Check available storage.")); };
  });
}
export const intelligenceStore = {
  versions: (apiId?: string) => read<SpecVersion>("versions", apiId),
  comparisons: (apiId?: string) => read<Comparison>("comparisons", apiId),
  saveVersions: (versions: SpecVersion[]) => write("versions", versions),
  saveComparison: (comparison: Comparison) => write("comparisons", [comparison]),
  async saveAnalysis(versions: SpecVersion[], comparison: Comparison) {
    const db = await openDatabase();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["versions", "comparisons"], "readwrite");
      for (const version of versions) tx.objectStore("versions").put(version);
      tx.objectStore("comparisons").put(comparison);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error("Analysis could not be saved. Check browser storage capacity.")); };
    });
  },
  clear: async () => {
    const db = await openDatabase();
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(["versions", "comparisons", "dependencyGraph", "regressionPlans"], "readwrite");
      transaction.objectStore("versions").clear();
      transaction.objectStore("comparisons").clear();
      transaction.objectStore("dependencyGraph").clear();
      transaction.objectStore("regressionPlans").clear();
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = transaction.onabort = () => { db.close(); reject(new Error("Browser data could not be cleared.")); };
    });
  },
};

export const regressionStore = {
  async list(): Promise<RegressionTestPlan[]> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("regressionPlans", "readonly");
      const request = tx.objectStore("regressionPlans").getAll();
      tx.oncomplete = () => { db.close(); resolve(request.result as RegressionTestPlan[]); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error("Test plans could not be read.")); };
    });
  },
  async save(plan: RegressionTestPlan): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("regressionPlans", "readwrite");
      tx.objectStore("regressionPlans").add(plan);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error("Test plan could not be saved. Check browser storage.")); };
    });
  },
  async remove(id: string): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("regressionPlans", "readwrite");
      tx.objectStore("regressionPlans").delete(id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error("Test plan could not be deleted.")); };
    });
  },
};
