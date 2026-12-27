import Link from "next/link";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
export default function Signup() {
  return <AuthFrame title="Create your account" description="Set up your identity to create or join a workspace.">
    <AuthForm kind="signup" /><div className="auth-links">Already registered? <Link href="/login">Sign in</Link></div>
  </AuthFrame>;
}
