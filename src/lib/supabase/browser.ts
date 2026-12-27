"use client";

import type { Database } from "@/types/database.types";

import { createBrowserClient } from "@supabase/ssr";
import { requireSupabaseConfig } from "./env";

// Call lazily from cloud-only features. Local mode never creates a client.
export function createBrowserSupabaseClient() {
  const { url, publishableKey } = requireSupabaseConfig();
  return createBrowserClient<Database>(url, publishableKey);
}
