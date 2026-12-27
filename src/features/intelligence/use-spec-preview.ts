"use client";

import { useEffect, useState } from "react";
import type { SpecVersion } from "@/domain/openapi/types";

const cache = new WeakMap<File, SpecVersion>();
type Preview = { file: File; version?: SpecVersion; error?: string; state?: "Reading" | "Validating" };

export function useSpecPreview(file: File | undefined): Preview | undefined {
  const [result, setResult] = useState<Preview>();
  useEffect(() => {
    if (!file) return;
    if (!/\.(json|ya?ml)$/i.test(file.name) || file.size > 5_000_000) {
      return;
    }
    const cached = cache.get(file);
    if (cached) return;
    let active = true;
    let worker: Worker | undefined;
    let timer: number | undefined;
    const fail = (error: string) => {
      if (!active) return;
      worker?.terminate(); window.clearTimeout(timer);
      setResult({ file, error });
    };
    void file.text().then(text => {
      if (!active) return;
      setResult({ file, state: "Validating" });
      try {
        worker = new Worker(new URL("../../domain/openapi/analysis-worker.ts", import.meta.url));
        timer = window.setTimeout(() => fail("Validation timed out. Replace the file or try again."), 30000);
        worker.onmessage = (event: MessageEvent<{ ready?: boolean; preview?: SpecVersion; error?: string }>) => {
          if (!active) return;
          if (event.data.ready) { worker?.postMessage({ kind: "preview", text, name: file.name }); return; }
          if (event.data.error || !event.data.preview) { fail(event.data.error || "Validation failed."); return; }
          cache.set(file, event.data.preview);
          worker?.terminate(); window.clearTimeout(timer);
          setResult({ file, version: event.data.preview });
        };
        worker.onerror = () => fail("Could not validate this file. Replace it and retry.");
      } catch { fail("Could not start file validation. Please retry."); }
    }).catch(() => fail("Could not read this file."));
    return () => { active = false; worker?.terminate(); window.clearTimeout(timer); };
  }, [file]);
  if (!file) return undefined;
  if (!/\.(json|ya?ml)$/i.test(file.name) || file.size > 5_000_000)
    return { file, error: "Choose a JSON or YAML file up to 5 MB." };
  const cached = cache.get(file);
  if (cached) return { file, version: cached };
  return result?.file === file ? result : { file, state: "Reading" };
}
