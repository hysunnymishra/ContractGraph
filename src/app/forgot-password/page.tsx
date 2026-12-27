import Link from "next/link";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
export default async function Forgot({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthFrame title="Reset your password" description="Request a secure recovery link for your account.">
    {error && <p className="form-error" role="alert">Open the recovery link in the browser where you requested it, or request a new link.</p>}
    <AuthForm kind="forgot" /><div className="auth-links"><Link href="/login">Back to sign in</Link></div>
  </AuthFrame>;
}
