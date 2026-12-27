import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { emailRateLimit, emailRateLimitMessage, observeAuthFetch } from "@/features/auth/email-rate-limit";

describe("email rate limits", () => {
  it("recognizes structured codes and HTTP status without inventing a reset", () => {
    for (const error of [{ code: "over_email_send_rate_limit" }, { status: 429 }, { code: "over_request_rate_limit" }]) {
      expect(emailRateLimit(error, null)).toEqual({ error: emailRateLimitMessage });
    }
    expect(emailRateLimit({ status: 400, code: "validation_failed" }, null)).toBeNull();
    expect(emailRateLimit(null, "60")).toBeNull();
  });
  it("uses valid Retry-After seconds or HTTP dates and ignores invalid values", () => {
    const now = Date.parse("Mon, 01 Jan 2024 00:00:00 GMT");
    expect(emailRateLimit({ status: 429 }, "60", now)?.retryAt).toBe(now + 60000);
    expect(emailRateLimit({ status: 429 }, "Mon, 01 Jan 2024 00:02:00 GMT", now)?.retryAt).toBe(now + 120000);
    for (const value of ["-1", "tomorrow", "99999999999999", "1.5"]) {
      expect(emailRateLimit({ status: 429 }, value, now)?.retryAt).toBeUndefined();
    }
  });
  it("captures SDK response headers with a mocked transport and never contacts a service", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      code: "over_email_send_rate_limit", msg: "Rate limit",
    }), { status: 429, headers: { "content-type": "application/json", "x-supabase-api-version": "2024-01-01", "retry-after": "90" } }));
    let retry: string | null = null;
    const client = createClient("http://127.0.0.1:54321", "test-key", {
      global: { fetch: observeAuthFetch(value => { retry = value; }, transport) },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error } = await client.auth.resetPasswordForEmail("fixture@example.test");
    expect(transport).toHaveBeenCalledTimes(1);
    expect(emailRateLimit(error, retry, 1000)).toEqual({ error: emailRateLimitMessage, retryAt: 91000 });
  });
});
