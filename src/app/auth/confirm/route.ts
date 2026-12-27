import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { authReady, destination, markRecovery } from "@/features/auth/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const type = params.get("type");
  const hash = params.get("token_hash");
  const go = (path: string) => {
    const response = new NextResponse(null, { status: 303, headers: { Location: path } });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  const failure = type === "recovery" ? "/reset-password?error=invalid" : "/verify-email?error=invalid";
  if (!authReady() || !hash || (type !== "signup" && type !== "recovery")) return go(failure);
  try {
    const client = await createServerSupabaseClient();
    const { data, error } = await client.auth.verifyOtp({ token_hash: hash, type });
    if (error || !data.user || !data.session) return go(failure);
    if (type === "recovery") {
      await markRecovery(data.user.id);
      return go("/reset-password");
    }
    return go(await destination(data.user.id));
  } catch { return go(failure); }
}
