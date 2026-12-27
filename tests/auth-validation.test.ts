import { describe, expect, it } from "vitest";
import { loginSchema, onboardingSchema, resetSchema, signupSchema, validationErrors } from "@/features/auth/validation";

describe("authentication validation", () => {
  it("normalizes email and rejects empty login passwords", () => {
    expect(loginSchema.parse({email:"Engineer@Example.test",password:"example"}).email).toBe("engineer@example.test");
    expect(loginSchema.safeParse({email:"engineer@example.test",password:""}).success).toBe(false);
  });
  it("requires matching passwords and reports the confirmation field", () => {
    const result = signupSchema.safeParse({name:"Example Engineer",email:"engineer@example.test",password:"password123",confirm:"different"});
    expect(result.success).toBe(false);
    if (!result.success) expect(validationErrors(result.error).fields?.confirm).toBe("Passwords must match.");
  });
  it("rejects short replacement passwords", () => {
    expect(resetSchema.safeParse({password:"short",confirm:"short"}).success).toBe(false);
  });
  it("requires both onboarding names and trims whitespace", () => {
    expect(onboardingSchema.safeParse({organization:" ",workspace:"Workspace"}).success).toBe(false);
    expect(onboardingSchema.parse({organization:" Atlas ",workspace:" Platform "})).toEqual({organization:"Atlas",workspace:"Platform"});
  });
});
