import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { authReady, destination } from "@/features/auth/server";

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
    const { data, error } = await (await createServerSupabaseClient()).auth.exchangeCodeForSession(code);
    if (error || !data.user) return go("/login?error=callback");
    return go(await destination(data.user.id));
  } catch { return go("/login?error=callback"); }
}
