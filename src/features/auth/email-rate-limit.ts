import type { FormState } from "./validation";

export const emailRateLimitMessage = "We've reached the email sending limit. Please wait before requesting another email.";

// Supabase Auth errors do not retain response headers. Observe only the
// Retry-After header, without reading bodies or logging request information.
export function observeAuthFetch(onRetryAfter: (value: string | null) => void, fetcher: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const response = await fetcher(input, init);
    if (response.status === 429) onRetryAfter(response.headers.get("retry-after"));
    return response;
  };
}

export function emailRateLimit(error: { code?: string; status?: number } | null, retryAfter: string | null, now = Date.now()): FormState | null {
  if (!error || (error.status !== 429 && error.code !== "over_email_send_rate_limit" && error.code !== "over_request_rate_limit")) return null;
  let retryAt: number | undefined;
  if (retryAfter && /^\d+$/.test(retryAfter.trim())) {
    const seconds = Number(retryAfter.trim());
    if (Number.isSafeInteger(seconds) && seconds <= 86400 * 7) retryAt = now + seconds * 1000;
  } else if (retryAfter && /^[A-Za-z]{3}, /.test(retryAfter)) {
    const parsed = Date.parse(retryAfter);
    if (Number.isFinite(parsed) && parsed > now && parsed <= now + 86400 * 7 * 1000) retryAt = parsed;
  }
  return { error: emailRateLimitMessage, ...(retryAt !== undefined ? { retryAt } : {}) };
}
