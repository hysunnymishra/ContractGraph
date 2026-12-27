import Link from "next/link";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
import { validRecovery, verifiedUser } from "@/features/auth/server";
export default async function ResetPassword() {
  const user = await verifiedUser();
  const valid = user && await validRecovery(user.id);
  return <AuthFrame title="Choose a new password" description="Use a verified recovery link to replace your password.">
    {valid ? <AuthForm kind="reset" /> : <p className="form-error" role="alert">This recovery link is invalid or expired. Request a new link.</p>}
    <div className="auth-links"><Link href="/forgot-password">Request a recovery link</Link><Link href="/login">Sign in</Link></div>
  </AuthFrame>;
}
