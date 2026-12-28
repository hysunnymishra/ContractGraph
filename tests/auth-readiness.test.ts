import { describe, expect, it } from "vitest";
import { validateAuthSettings, maskEmail } from "@/features/auth/settings";
import { recoveryToken, verifyRecoveryToken, recoveryIntent, verifyRecoveryIntent } from "@/features/auth/recovery";
import { authorizedOrganizations } from "@/features/auth/cloud-data";
import { paymentPreview } from "@/features/landing/payment-preview";

const secret = Buffer.alloc(48,7).toString("base64url");
describe("authentication readiness",()=>{
  it("fails closed on missing, weak or unsafe configuration",()=>{
    expect(validateAuthSettings(undefined,secret)).toBeNull();
    expect(validateAuthSettings("https://example.test",undefined)).toBeNull();
    expect(validateAuthSettings("https://example.test","short")).toBeNull();
    expect(validateAuthSettings("http://example.test",secret,true)).toBeNull();
    expect(validateAuthSettings("https://example.test/path",secret)).toBeNull();
    expect(validateAuthSettings("http://localhost:3000",secret)).toBeNull();
    expect(validateAuthSettings("http://localhost:3000",secret,true)?.origin).toBe("http://localhost:3000");
  });
  it("masks recipients and preserves no full local part",()=>{
    expect(maskEmail("long-identity@example.test")).toBe("l•••@example.test");
    expect(maskEmail("invalid")).toBeNull();
    expect(maskEmail("a@"+"x".repeat(63)+".example.test")).toBe("a•••@"+"x".repeat(63)+".example.test");
  });
  it("rejects expired, tampered and other-user recovery tokens",()=>{
    const token = recoveryToken("user-a",secret,1000000);
    expect(verifyRecoveryToken(token,"user-a",secret,1000000)).toBe(true);
    expect(verifyRecoveryToken(token,"user-a",secret,1600000)).toBe(false);
    expect(verifyRecoveryToken(token,"user-b",secret,1000000)).toBe(false);
    expect(verifyRecoveryToken(token+"x","user-a",secret,1000000)).toBe(false);
  });
  it("binds recovery intent to a verified email and expires it",()=>{
    const intent = recoveryIntent("engineer@example.test",secret,1000000);
    expect(verifyRecoveryIntent(intent,"engineer@example.test",secret,1000000)).toBe(true);
    expect(verifyRecoveryIntent(intent,"other@example.test",secret,1000000)).toBe(false);
    expect(verifyRecoveryIntent(intent+"x","engineer@example.test",secret,1000000)).toBe(false);
    expect(verifyRecoveryIntent(intent,"engineer@example.test",secret,1600000)).toBe(false);
  });
  it("excludes organizations and workspaces without membership",()=>{
    const result = authorizedOrganizations([{organization_id:"a",role:"viewer"}],
      [{id:"a",name:"Atlas"},{id:"b",name:"Nimbus"}],
      [{id:"1",name:"A",description:"",organization_id:"a"},{id:"2",name:"B",description:"",organization_id:"b"}]);
    expect(result).toEqual([{id:"a",name:"Atlas",role:"viewer",workspaces:[{id:"1",name:"A",description:"",organization_id:"a"}]}]);
  });
  it("computes field-specific impact without highlighting unrelated integrations",()=>{
    const preview = paymentPreview();
    expect(preview.field).toBe("payment_status");
    expect(preview.impacts.map(i=>i.label)).toEqual(expect.arrayContaining(["Payment Service","Checkout Workflow","Order Confirmation Workflow"]));
    expect(preview.impacts.map(i=>i.id)).not.toContain("payment-demo-unrelated");
    expect(preview.impacts.map(i=>i.id)).not.toContain("payment-demo-refund");
    expect(preview.impacts.find(i=>i.id === "payment-demo-service")?.direct).toBe(true);
    expect(preview.impacts.find(i=>i.id === "payment-demo-checkout")?.direct).toBe(false);
    expect(preview.impacts.map(i=>i.id)).not.toContain("payment-demo-reporting");
  });
});
