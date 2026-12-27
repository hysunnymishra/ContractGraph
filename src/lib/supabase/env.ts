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
  return validateSupabaseConfig(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
export function requireSupabaseConfig(): SupabaseConfig {
  const result = supabaseConfig();
  if (result.status !== "ready") throw new Error(result.message);
  return result.config;
}
