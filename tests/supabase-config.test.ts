import { describe, expect, it } from "vitest";
import { validateSupabaseConfig } from "../src/lib/supabase/env";

const url = "https://example-project.supabase.co";
const key = "sb_publishable_" + "x".repeat(24);
describe("Supabase configuration", () => {
  it("keeps local mode available when unconfigured", () => {
    expect(validateSupabaseConfig("", "").status).toBe("missing");
    expect(validateSupabaseConfig(url, "").status).toBe("invalid");
  });
  it("accepts a hosted HTTPS origin and publishable key", () => {
    expect(validateSupabaseConfig(url + "/", key)).toEqual({ status: "ready", config: { url, publishableKey: key } });
  });
  it("rejects unsafe origins and privileged keys without echoing values", () => {
    for (const origin of ["http://example-project.supabase.co", "https://example.com", url + "/rest", url + "?key=x", "https://user:pass@example-project.supabase.co"])
      expect(validateSupabaseConfig(origin, key).status).toBe("invalid");
    for (const invalid of ["sb_secret_" + "x".repeat(24), "legacy.jwt.key", "short"]) {
      const result = validateSupabaseConfig(url, invalid);
      expect(result.status).toBe("invalid");
      expect(JSON.stringify(result)).not.toContain(invalid);
    }
  });
});
