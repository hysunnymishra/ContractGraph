import { createHmac, timingSafeEqual } from "node:crypto";

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}
export function recoveryToken(userId: string, secret: string, now = Date.now()) {
  const payload = userId+"."+Math.floor(now/1000+600);
  return payload+"."+sign(payload,secret);
}
export function verifyRecoveryToken(token: string, userId: string, secret: string, now = Date.now()) {
  const [id, expiry, sig, extra] = token.split(".");
  if (extra || id !== userId || !/^\d+$/.test(expiry || "") || Number(expiry) <= now/1000 || !sig) return false;
  const expected = Buffer.from(sign(id+"."+expiry,secret));
  const received = Buffer.from(sig);
  return expected.length === received.length && timingSafeEqual(expected,received);
}

// Bind a recovery request to the email returned by the verified PKCE exchange.
export function recoveryIntent(email: string, secret: string, now = Date.now()) {
  const expiry = String(Math.floor(now / 1000 + 600));
  return expiry+"."+sign("recovery-intent:"+expiry+":"+email.trim().toLowerCase(), secret);
}
export function verifyRecoveryIntent(token: string, email: string, secret: string, now = Date.now()) {
  const [expiry, signature, extra] = token.split(".");
  if (extra || !/^\d+$/.test(expiry || "") || Number(expiry) <= now / 1000 || !signature) return false;
  const expected = Buffer.from(sign("recovery-intent:"+expiry+":"+email.trim().toLowerCase(), secret));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
