import Link from "next/link";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
export default function Forgot() {
  return <AuthFrame title="Reset your password" description="Request a secure recovery link for your account.">
    <AuthForm kind="forgot" /><div className="auth-links"><Link href="/login">Back to sign in</Link></div>
  </AuthFrame>;
}
