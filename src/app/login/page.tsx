import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
import { destination, verifiedUser } from "@/features/auth/server";

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string; error?: string }> }) {
  const user = await verifiedUser();
  if (user) redirect(await destination(user.id));
  const params = await searchParams;
  return <AuthFrame title="Sign in" description="Access your organization workspace.">
    {params.reset && <p className="form-success" role="status">Password updated. Sign in with your new password.</p>}
    {params.error && <p className="form-error" role="alert">This link is invalid or expired. Open it in the browser where you requested it, or sign in or request a new link.</p>}
    <AuthForm kind="login" />
    <div className="auth-links"><Link href="/forgot-password">Forgot password?</Link><Link href="/signup">Create an account</Link></div>
  </AuthFrame>;
}
