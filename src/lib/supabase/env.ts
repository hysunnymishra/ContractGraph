export type SupabaseConfig = { url: string; publishableKey: string };
type ConfigResult = { status: "ready"; config: SupabaseConfig } | { status: "missing" | "invalid"; message: string };

export function validateSupabaseConfig(url: string | undefined, key: string | undefined): ConfigResult {
  if (!url?.trim() && !key?.trim()) return { status: "missing", message: "Supabase is not configured. Local mode remains available." };
  if (!url?.trim() || !key?.trim()) return { status: "invalid", message: "Set both the Supabase project URL and publishable key." };
  let parsed: URL;
  try { parsed = new URL(url.trim()); } catch { return { status: "invalid", message: "The Supabase project URL is invalid." }; }
  if (parsed.protocol !== "https:" || !/^[a-z0-9-]+\.supabase\.co$/i.test(parsed.hostname) ||
    parsed.username || parsed.password || parsed.port || parsed.pathname !== "/" || parsed.search || parsed.hash)
    return { status: "invalid", message: "Use the HTTPS origin of a hosted *.supabase.co project." };
  if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key.trim()))
    return { status: "invalid", message: "Use a Supabase publishable key, never a secret or service-role key." };
  return { status: "ready", config: { url: parsed.origin, publishableKey: key.trim() } };
}

// Direct references allow Next.js to inline public values in browser bundles.
export function supabaseConfig() {
  // Explicitly isolated local integration runs may use the CLI's loopback API.
  if (process.env.CG_LOCAL_AUTH_TEST === "1" &&
      (process.env.NODE_ENV !== "production" || (process.env.CG_LOCAL_AUTH_PRODUCTION === "1" && process.env.CG_LOCAL_AUTH_BUILD === "1"))) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    try {
      const parsed = new URL(url || "");
      if (parsed.protocol === "http:" && ["127.0.0.1","localhost"].includes(parsed.hostname) &&
          !parsed.username && !parsed.password && parsed.pathname === "/" && !parsed.search && !parsed.hash && /^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key || ""))
        return { status: "ready" as const, config: { url: parsed.origin, publishableKey: key! } };
    } catch { /* Fail closed in the isolated test mode. */ }
    return { status: "invalid" as const, message: "Invalid local test configuration." };
  }
  return validateSupabaseConfig(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
export function requireSupabaseConfig(): SupabaseConfig {
  const result = supabaseConfig();
  if (result.status !== "ready") throw new Error(result.message);
  return result.config;
}
