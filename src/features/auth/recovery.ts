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
