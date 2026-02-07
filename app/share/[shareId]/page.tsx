import { EditorShell } from "@/components/editor/editor-shell";
import { prisma } from "@/lib/db";
import { getSessionTokenFromCookies } from "@/lib/server-session";
import { verifySession } from "@/lib/session";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";

export default async function SharePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;

  const file = await prisma.file.findFirst({
    where: { shareId },
    select: { id: true, name: true, ownerId: true, shareId: true },
  });
  if (!file) notFound();

  const token = await getSessionTokenFromCookies();
  const userId = token ? await verifySession(token).catch(() => null) : null;
  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true },
      })
    : null;

  const guestId = randomUUID();

  return (
    <EditorShell
      mode="view"
      file={{
        id: file.id,
        name: file.name,
        shareId: file.shareId,
        ownerId: file.ownerId,
      }}
      user={
        user ?? {
          id: `guest-${guestId}`,
          email: `guest+${guestId}@share`,
          name: `Guest ${guestId.slice(0, 4)}`,
        }
      }
      shareId={shareId}
    />
  );
}
