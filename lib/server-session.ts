import { SESSION_COOKIE } from "@/lib/session";
import { cookies } from "next/headers";

export async function getSessionTokenFromCookies() {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}
