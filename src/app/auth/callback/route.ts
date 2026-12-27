import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { authReady, consumeRecoveryIntent, destination, markRecovery } from "@/features/auth/server";

export async function GET(request: NextRequest) {
  const go = (path: string) => {
    const response = new NextResponse(null, { status: 303, headers: { Location: path } });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  const code = request.nextUrl.searchParams.get("code");
  if (!authReady() || !code) return go("/login?error=callback");
  try {
    const client = await createServerSupabaseClient();
    let recovery = false;
    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) recovery = true;
    });
    let result;
    try { result = await client.auth.exchangeCodeForSession(code); }
    finally { subscription.subscription.unsubscribe(); }
    if (result.error || !result.data.user || !result.data.session) return go("/login?error=callback");
    if (recovery) {
      if (!result.data.user.email || !await consumeRecoveryIntent(result.data.user.email)) {
        await client.auth.signOut({ scope: "local" });
        return go("/forgot-password?error=recovery");
      }
      await markRecovery(result.data.user.id);
      return go("/reset-password");
    }
    return go(await destination(result.data.user.id));
  } catch { return go("/login?error=callback"); }
}
