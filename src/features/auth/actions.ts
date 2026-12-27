"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { maskEmail } from "./settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { appOrigin, authReady, clearRecovery, destination, markRecoveryIntent, onboardingIds, requireUser, validRecovery } from "./server";
import { emailSchema, loginSchema, onboardingSchema, resetSchema, signupSchema, validationErrors, type FormState } from "./validation";
import { emailRateLimit, observeAuthFetch } from "./email-rate-limit";

function fields(data: FormData, names: string[]) {
  return Object.fromEntries(names.map(name => [name, typeof data.get(name) === "string" ? data.get(name) : ""]));
}
const unavailable = { error: "Authentication is temporarily unavailable. Please try again later." };
async function emailClient() {
  let retryAfter: string | null = null;
  const client = await createServerSupabaseClient(observeAuthFetch(value => { retryAfter = value; }));
  return { client, limited: (error: { code?: string; status?: number } | null) => emailRateLimit(error, retryAfter) };
}

export async function login(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(fields(form, ["email","password"]));
  if (!parsed.success) return validationErrors(parsed.error);
  if (!authReady()) return unavailable;
  const client = await createServerSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: error?.code === "email_not_confirmed"
    ? "Confirm your email before signing in. You can request another confirmation." : "Email or password is incorrect." };
  redirect(await destination(data.user.id));
}
export async function signup(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(fields(form, ["name","email","password","confirm"]));
  if (!parsed.success) return validationErrors(parsed.error);
  if (!authReady()) return unavailable;
  const { client, limited } = await emailClient();
  const { data, error } = await client.auth.signUp({
    email: parsed.data.email, password: parsed.data.password,
    options: { data: { full_name: parsed.data.name }, emailRedirectTo: appOrigin()+"/auth/callback" },
  });
  const rateLimit = limited(error);
  if (rateLimit) return rateLimit;
  if (error && error.code !== "user_already_exists") return { error: "Unable to register now. Please try again later." };
  if (data.session && data.user) redirect(await destination(data.user.id));
  const masked = maskEmail(parsed.data.email);
  if (masked) (await cookies()).set("cg-pending-email", masked, { httpOnly: true, sameSite: "lax",
    secure: appOrigin().startsWith("https:"), path: "/verify-email", maxAge: 1800 });
  redirect("/verify-email");
}
export async function resend(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { fields: { email: "Enter a valid email address." }, error: "Check your email address." };
  if (!authReady()) return unavailable;
  const { client, limited } = await emailClient();
  const { error } = await client.auth.resend({ type: "signup", email: parsed.data,
    options: { emailRedirectTo: appOrigin()+"/auth/callback" } });
  const rateLimit = limited(error);
  if (rateLimit) return rateLimit;
  if (error) return unavailable;
  return { success: "If confirmation is needed, an email will arrive shortly." };
}
export async function forgot(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { fields: { email: "Enter a valid email address." }, error: "Check your email address." };
  if (!authReady()) return unavailable;
  const { client, limited } = await emailClient();
  const { error } = await client.auth.resetPasswordForEmail(parsed.data, { redirectTo: appOrigin()+"/auth/callback" });
  const rateLimit = limited(error);
  if (rateLimit) return rateLimit;
  if (error) return unavailable;
  if (!error) await markRecoveryIntent(parsed.data);
  return { success: "If an account exists, a recovery email will arrive shortly." };
}
export async function reset(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(fields(form, ["password","confirm"]));
  if (!parsed.success) return validationErrors(parsed.error);
  const user = await requireUser();
  if (!await validRecovery(user.id)) return { error: "This recovery session has expired. Request a new link." };
  const client = await createServerSupabaseClient();
  const { error } = await client.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Unable to update your password. Request a new recovery link if this persists." };
  await clearRecovery();
  await client.auth.signOut({ scope: "global" });
  redirect("/login?reset=1");
}
export async function signout() {
  if (authReady()) await (await createServerSupabaseClient()).auth.signOut({ scope: "local" });
  await clearRecovery();
  redirect("/login");
}
export async function onboard(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = onboardingSchema.safeParse(fields(form, ["organization","workspace"]));
  if (!parsed.success) return validationErrors(parsed.error);
  const user = await requireUser();
  const client = await createServerSupabaseClient();
  const { slug, workspace: workspaceId } = onboardingIds(user.id);
  const { data: existing, error: lookupError } = await client.from("organizations").select("id,created_by").eq("slug", slug).maybeSingle();
  if (lookupError) return { error: "Unable to check your organization. Try again." };
  let org = existing?.created_by === user.id ? existing.id : null;
  if (!org) {
    const { data: member } = await client.from("organization_members").select("organization_id").eq("user_id", user.id).limit(1);
    if (member?.length) redirect("/dashboard");
    const created = await client.rpc("create_organization", { org_name: parsed.data.organization, org_slug: slug });
    if (created.error) {
      // Another submission may have created the organization first.
      const retry = await client.from("organizations").select("id,created_by").eq("slug",slug).maybeSingle();
      if (!retry.data || retry.data.created_by !== user.id) return { error: "Unable to create your organization. Try again." };
      org = retry.data.id;
    } else org = created.data;
  }
  if (!org) return { error: "Unable to create your organization. Try again." };
  const workspace = await client.from("workspaces").insert({
    id: workspaceId, organization_id: org, name: parsed.data.workspace, created_by: user.id,
  });
  if (workspace.error) {
    const retry = await client.from("workspaces").select("id").eq("id",workspaceId).eq("organization_id",org).maybeSingle();
    if (!retry.data) return { error: "Organization created. Retry to finish workspace setup." };
  }
  redirect("/dashboard");
}
