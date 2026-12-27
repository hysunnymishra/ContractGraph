import "server-only";
import { createHmac } from "node:crypto";
import { recoveryToken, verifyRecoveryToken, recoveryIntent, verifyRecoveryIntent } from "./recovery";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/env";
import { validateAuthSettings } from "./settings";

function settings() {
  const localTest = process.env.NODE_ENV !== "production" ||
    (process.env.CG_LOCAL_AUTH_TEST === "1" && process.env.CG_LOCAL_AUTH_PRODUCTION === "1" && process.env.CG_LOCAL_AUTH_BUILD === "1");
  return validateAuthSettings(process.env.APP_URL, process.env.AUTH_FLOW_SECRET, localTest);
}
export function appOrigin() {
  const config = settings();
  if (!config) throw new Error("Authentication setup is incomplete.");
  return config.origin;
}
export function authReady() { return supabaseConfig().status === "ready" && !!settings(); }
export async function verifiedUser() {
  if (!authReady()) return null;
  const client = await createServerSupabaseClient();
  const { data, error } = await client.auth.getUser();
  return error ? null : data.user;
}
export async function requireUser() {
  const user = await verifiedUser();
  if (!user) redirect("/login");
  return user;
}
export async function memberships() {
  const client = await createServerSupabaseClient();
  const { data, error } = await client.from("organization_members").select("organization_id,role");
  if (error) throw new Error("Unable to load memberships.");
  return data;
}
export function onboardingIds(userId: string) {
  const secret = settings()?.secret;
  if (!secret) throw new Error("Authentication setup is incomplete.");
  const digest = createHmac("sha256", secret).update("onboarding:"+userId).digest("hex");
  const uuid = digest.slice(0, 32).split("");
  uuid[12] = "4";
  uuid[16] = "8";
  const hex = uuid.join("");
  return { slug: "org-"+digest.slice(0,32), workspace: [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-") };
}
export async function destination(userId: string) {
  const client = await createServerSupabaseClient();
  const { data, error } = await client.from("organization_members").select("organization_id,role").eq("user_id", userId);
  if (error) return "/onboarding";
  if (!data.length) return "/onboarding";
  const ids = onboardingIds(userId);
  const { data: pending } = await client.from("organizations").select("id").eq("slug", ids.slug).eq("created_by", userId).maybeSingle();
  if (pending) {
    const { data: ws } = await client.from("workspaces").select("id").eq("organization_id", pending.id).eq("id", ids.workspace).maybeSingle();
    if (!ws) return "/onboarding";
  }
  return "/dashboard";
}
const recoveryCookie = "cg-recovery";
export async function markRecovery(userId: string) {
  const secret = settings()?.secret;
  if (!secret) throw new Error("Authentication setup is incomplete.");
  const store = await cookies();
  store.set(recoveryCookie, recoveryToken(userId,secret), { httpOnly: true, secure: appOrigin().startsWith("https:"), sameSite: "lax", path: "/reset-password", maxAge: 600 });
}
export async function validRecovery(userId: string) {
  const token = (await cookies()).get(recoveryCookie)?.value;
  const secret = settings()?.secret;
  return !!token && !!secret && verifyRecoveryToken(token,userId,secret);
}
export async function clearRecovery() {
  (await cookies()).set(recoveryCookie, "", { httpOnly: true, path: "/reset-password", maxAge: 0, sameSite: "lax" });
}

const intentCookie = "cg-recovery-intent";
export async function markRecoveryIntent(email: string) {
  const secret = settings()?.secret;
  if (!secret) throw new Error("Authentication setup is incomplete.");
  (await cookies()).set(intentCookie, recoveryIntent(email, secret), {
    httpOnly: true, secure: appOrigin().startsWith("https:"), sameSite: "lax", path: "/auth/callback", maxAge: 600,
  });
}
export async function consumeRecoveryIntent(email: string) {
  const store = await cookies();
  const token = store.get(intentCookie)?.value;
  const secret = settings()?.secret;
  store.set(intentCookie, "", { httpOnly: true, secure: appOrigin().startsWith("https:"),
    sameSite: "lax", path: "/auth/callback", maxAge: 0 });
  return !!token && !!secret && verifyRecoveryIntent(token, email, secret);
}
