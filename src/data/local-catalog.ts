import { emptyCatalog } from "@/data/demo";
import type { CatalogState } from "@/domain/catalog";

const key = "contractgraph.catalog.v1";

export function subscribeToCatalog(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) callback();
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function loadCatalog(): CatalogState {
  const raw = window.localStorage.getItem(key);
  if (!raw) return emptyCatalog;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || !("apis" in parsed) || !Array.isArray(parsed.apis) ||
    !("activity" in parsed) || !Array.isArray(parsed.activity) || !("demonstration" in parsed) ||
    typeof parsed.demonstration !== "boolean") throw new Error("Local workspace data could not be read.");
  return parsed as CatalogState;
}

export function saveCatalog(state: CatalogState) {
  window.localStorage.setItem(key, JSON.stringify(state));
}
