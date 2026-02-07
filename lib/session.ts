import { jwtVerify, SignJWT } from "jose";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "fg_session";

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Missing env var: SESSION_SECRET");
  return new TextEncoder().encode(secret);
}

export async function signSession(userId: string) {
  const secret = getSessionSecret();
  return new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret);
}

export async function verifySession(token: string) {
  const secret = getSessionSecret();
  const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
  const uid = payload.uid;
  return typeof uid === "string" ? uid : null;
}

export function getSessionTokenFromRequest(req: NextRequest) {
  return req.cookies.get(SESSION_COOKIE)?.value ?? null;
}

