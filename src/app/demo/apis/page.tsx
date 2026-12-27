import { Suspense } from "react";
import { Registry } from "@/features/catalog/registry";

export default function ApisPage() {
  return <Suspense fallback={<p role="status">Loading registry…</p>}><Registry /></Suspense>;
}
