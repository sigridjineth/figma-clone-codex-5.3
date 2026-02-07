import { prisma } from "@/lib/db";
import { getSessionTokenFromCookies } from "@/lib/server-session";
import { verifySession } from "@/lib/session";
import { notFound, redirect } from "next/navigation";
import { EditorShell } from "@/components/editor/editor-shell";

export default async function FileEditorPage({
  params,
}: {
  params: Promise<{ fileId: string }>;
}) {
  const { fileId } = await params;

  const token = await getSessionTokenFromCookies();
  const userId = token ? await verifySession(token).catch(() => null) : null;
  if (!userId) redirect("/login");

  const file = await prisma.file.findFirst({
    where: {
      id: fileId,
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    select: { id: true, name: true, ownerId: true, shareId: true, updatedAt: true },
  });

  if (!file) notFound();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
  if (!user) redirect("/login");

  return (
    <EditorShell
      mode="edit"
      file={{
        id: file.id,
        name: file.name,
        shareId: file.shareId,
        ownerId: file.ownerId,
      }}
      user={{ id: user.id, email: user.email, name: user.name }}
    />
  );
}
