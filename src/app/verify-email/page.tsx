import Link from "next/link";
import { cookies } from "next/headers";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
export default async function Verify({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const recipient = (await cookies()).get("cg-pending-email")?.value;
  return <AuthFrame title="Check your email" description="Open the confirmation link in your inbox to finish signing in.">
    {error && <p className="form-error" role="alert">This link is invalid, expired or already used. Request another if needed.</p>}
    {recipient && <p className="auth-note break-text">Confirmation requested for {recipient}.</p>}
    <p className="auth-note">Need a new link? Enter your email below.</p><AuthForm kind="resend" />
    <div className="auth-links"><Link href="/login">Back to sign in</Link></div>
  </AuthFrame>;
}
