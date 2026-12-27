export type AuthSettings = { origin: string; secret: string };

export function validateAuthSettings(origin: string | undefined, secret: string | undefined, localTest = false): AuthSettings | null {
  if (!origin || !secret || secret.length > 256 || !/^[A-Za-z0-9+/_-]{43,}={0,2}$/.test(secret)) return null;
  // Require an encoded random key of at least 32 bytes.
  if (Buffer.from(secret, "base64url").length < 32) return null;
  try {
    const url = new URL(origin);
    const loopback = ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !(localTest && loopback && url.protocol === "http:")) ||
        url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return { origin: url.origin, secret };
  } catch { return null; }
}

export function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  return at > 0 ? email[0]+"•••"+email.slice(at) : null;
}
