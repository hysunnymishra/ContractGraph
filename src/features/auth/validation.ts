import { z } from "zod";

export const emailSchema = z.email().max(254).transform(v => v.trim().toLowerCase());
export const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.");
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") });
export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: emailSchema, password: passwordSchema, confirm: z.string(),
}).refine(v => v.password === v.confirm, { path: ["confirm"], message: "Passwords must match." });
export const resetSchema = z.object({ password: passwordSchema, confirm: z.string() })
  .refine(v => v.password === v.confirm, { path: ["confirm"], message: "Passwords must match." });
export const onboardingSchema = z.object({
  organization: z.string().trim().min(1).max(120), workspace: z.string().trim().min(1).max(120),
});
export type FormState = { error?: string; fields?: Record<string, string>; success?: string; retryAt?: number };
export function validationErrors(error: z.ZodError): FormState {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fields[key] ??= issue.message;
  }
  return { fields, error: "Check the highlighted fields." };
}
