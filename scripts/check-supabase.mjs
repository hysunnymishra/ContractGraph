import { validateSupabaseConfig } from "../src/lib/supabase/env.ts";

const result = validateSupabaseConfig(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
if (result.status !== "ready") {
  console.error(result.message + " Configure .env.local and retry.");
  process.exitCode = 1;
} else {
  try {
    // Public Auth settings endpoint. No user, session, table or write is involved.
    const response = await fetch(result.config.url + "/auth/v1/settings", {
      method: "GET", headers: { apikey: result.config.publishableKey },
      redirect: "error", signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      console.log("Supabase Auth endpoint is reachable and returned success.");
      console.log("User authentication and database authorization were not tested.");
    } else {
      console.error("Supabase endpoint responded with HTTP " + response.status + ".");
      console.error(response.status === 401 || response.status === 403
        ? "Check the project URL and publishable key. No user authorization was tested."
        : "Check the project status and URL. No user authorization was tested.");
      process.exitCode = 1;
    }
  } catch {
    console.error("Unable to reach Supabase. Check the project URL, network and project status.");
    process.exitCode = 1;
  }
}
