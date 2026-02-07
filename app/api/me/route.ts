import { prisma } from "@/lib/db";
import { getSessionTokenFromRequest, verifySession } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const token = getSessionTokenFromRequest(req);
  if (!token) return NextResponse.json({ user: null });

  const userId = await verifySession(token).catch(() => null);
  if (!userId) return NextResponse.json({ user: null });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  return NextResponse.json({ user });
}

