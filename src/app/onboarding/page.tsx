import { redirect } from "next/navigation";
import { AuthFrame } from "@/features/auth/frame";
import { AuthForm } from "@/features/auth/forms";
import { destination, requireUser } from "@/features/auth/server";
import { signout } from "@/features/auth/actions";
export default async function Onboarding() {
  const user = await requireUser();
  if (await destination(user.id) === "/dashboard") redirect("/dashboard");
  return <AuthFrame title="Set up your organization" description="Create your first organization and workspace. You can safely retry if setup is interrupted.">
    <AuthForm kind="onboard" /><form action={signout} className="auth-links"><button>Sign out</button></form>
  </AuthFrame>;
}
