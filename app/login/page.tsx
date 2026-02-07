import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionTokenFromCookies } from "@/lib/server-session";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const token = await getSessionTokenFromCookies();
  const userId = token ? await verifySession(token).catch(() => null) : null;
  if (userId) redirect("/app");

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Open your files, invite collaborators, and keep the pixels honest."
    >
      <LoginForm />
    </AuthShell>
  );
}
