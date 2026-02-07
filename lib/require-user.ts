import { getSessionTokenFromRequest, verifySession } from "@/lib/auth";
import type { NextRequest } from "next/server";

export async function requireUserId(req: NextRequest) {
  const token = getSessionTokenFromRequest(req);
  if (!token) return null;
  return verifySession(token).catch(() => null);
}

