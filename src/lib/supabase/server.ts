import type { Database } from "@/types/database.types";
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabaseConfig } from "./env";

export async function createServerSupabaseClient(fetcher?: typeof fetch) {
  const { url, publishableKey } = requireSupabaseConfig();
  const store = await cookies();
  return createServerClient<Database>(url, publishableKey, {
    ...(fetcher ? { global: { fetch: fetcher } } : {}),
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot write cookies. The proxy handles refresh.
        }
      },
    },
  });
}
