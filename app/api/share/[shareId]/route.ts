import { prisma } from "@/lib/db";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const { shareId } = await params;

  const file = await prisma.file.findFirst({
    where: { shareId },
    select: { id: true, name: true, shareId: true, createdAt: true, updatedAt: true },
  });

  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ file });
}

