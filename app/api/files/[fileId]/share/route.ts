import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/require-user";
import { NextResponse, type NextRequest } from "next/server";
import { v4 as uuidv4 } from "uuid";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;
  const userId = await requireUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const file = await prisma.file.findUnique({
    where: { id: fileId },
    select: { id: true, ownerId: true, shareId: true },
  });
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (file.ownerId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const shareId = uuidv4();
  const updated = await prisma.file.update({
    where: { id: fileId },
    data: { shareId },
    select: { shareId: true },
  });

  return NextResponse.json({ shareId: updated.shareId });
}

