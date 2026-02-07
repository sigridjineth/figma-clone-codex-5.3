import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/require-user";
import { createFileSchema } from "@/lib/validators";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const userId = await requireUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const files = await prisma.file.findMany({
    where: {
      OR: [
        { ownerId: userId },
        { members: { some: { userId } } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      ownerId: true,
      shareId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ files });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createFileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const file = await prisma.file.create({
    data: {
      name: parsed.data.name,
      ownerId: userId,
      members: {
        create: { userId, role: "OWNER" },
      },
    },
    select: {
      id: true,
      name: true,
      ownerId: true,
      shareId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ file }, { status: 201 });
}

