import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { getSessionTokenFromCookies } from "@/lib/server-session";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function SignupPage() {
  const token = await getSessionTokenFromCookies();
  const userId = token ? await verifySession(token).catch(() => null) : null;
  if (userId) redirect("/app");

  return (
    <AuthShell
      title="Make a studio."
      subtitle="One account, infinite canvases. Add a second tab to see live cursors."
    >
      <SignupForm />
    </AuthShell>
  );
}
