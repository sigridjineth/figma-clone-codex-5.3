import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/require-user";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;

  const userId = await requireUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const file = await prisma.file.findFirst({
    where: {
      id: fileId,
      OR: [
        { ownerId: userId },
        { members: { some: { userId } } },
      ],
    },
    select: {
      id: true,
      name: true,
      ownerId: true,
      shareId: true,
      createdAt: true,
      updatedAt: true,
      members: {
        where: { userId },
        select: { role: true },
      },
    },
  });

  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const role = file.ownerId === userId ? "OWNER" : file.members[0]?.role ?? "VIEWER";
  return NextResponse.json({
    file: {
      id: file.id,
      name: file.name,
      ownerId: file.ownerId,
      shareId: file.shareId,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt,
      role,
    },
  });
}

