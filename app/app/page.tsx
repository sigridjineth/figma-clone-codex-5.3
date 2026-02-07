import { LogoMark, LogoType } from "@/components/brand/logo";
import { LogoutButton } from "@/components/app/logout-button";
import { NewFileButton } from "@/components/app/new-file-button";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getSessionTokenFromCookies } from "@/lib/server-session";
import { verifySession } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AppHome() {
  const token = await getSessionTokenFromCookies();
  const userId = token ? await verifySession(token).catch(() => null) : null;
  if (!userId) redirect("/login");

  const [user, files] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, createdAt: true },
    }),
    prisma.file.findMany({
      where: {
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, updatedAt: true, createdAt: true },
    }),
  ]);

  if (!user) redirect("/login");

  return (
    <div className="min-h-full px-6 py-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 shadow-[0_18px_40px_rgba(20,16,10,0.10)]">
              <LogoMark />
            </div>
            <div className="flex flex-col">
              <LogoType className="text-xl" />
              <div className="text-xs text-[color:rgba(21,19,15,0.62)]">
                {user.name ? `${user.name} · ` : ""}
                {user.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NewFileButton />
            <LogoutButton />
          </div>
        </header>

        <div className="mt-10 flex items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
              FILES
            </div>
            <h1 className="mt-2 font-[var(--font-display)] text-3xl tracking-tight text-[var(--ink)]">
              Your studio shelf.
            </h1>
          </div>
          <div className="hidden text-right text-xs text-[color:rgba(21,19,15,0.54)] sm:block">
            Tip: open the same file in a second tab to test live sync.
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="group relative overflow-hidden p-6">
            <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(0,183,168,0.18),transparent_60%),linear-gradient(220deg,rgba(226,76,47,0.12),transparent_55%)] opacity-70 transition-opacity duration-200 group-hover:opacity-100" />
            <div className="relative flex h-full flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                  NEW
                </div>
                <div className="mt-2 text-lg font-semibold text-[var(--ink)]">
                  Start a fresh file
                </div>
                <p className="mt-2 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
                  Rectangles, ellipses, text, layers, and export. Then invite a
                  second tab.
                </p>
              </div>
              <div className="flex justify-start">
                <NewFileButton defaultName="Untitled" />
              </div>
            </div>
          </Card>

          {files.map((f) => (
            <Link key={f.id} href={`/app/files/${f.id}`}>
              <Card className="group h-full p-6 transition-transform duration-150 ease-out hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="truncate text-lg font-semibold text-[var(--ink)]">
                      {f.name}
                    </div>
                    <div className="mt-1 text-xs text-[color:rgba(21,19,15,0.56)]">
                      Updated{" "}
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "2-digit",
                        year: "numeric",
                      }).format(f.updatedAt)}
                    </div>
                  </div>
                  <div className="rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.45)] px-3 py-1 text-xs text-[color:rgba(21,19,15,0.6)]">
                    Open
                  </div>
                </div>

                <div className="mt-5 h-28 rounded-3xl border border-[color:rgba(28,22,12,0.12)] bg-[color:rgba(255,255,255,0.46)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                  <div className="relative h-full overflow-hidden rounded-3xl">
                    <div className="absolute -left-8 -top-6 h-24 w-24 rounded-full bg-[color:rgba(0,183,168,0.14)] blur-[1px]" />
                    <div className="absolute left-16 top-10 h-16 w-36 rounded-[2rem] bg-[color:rgba(226,76,47,0.10)]" />
                    <div className="absolute right-10 top-7 h-10 w-24 rounded-2xl bg-[color:rgba(31,111,235,0.10)]" />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>

        {files.length === 0 ? (
          <div className="mt-8 text-sm text-[color:rgba(21,19,15,0.62)]">
            No files yet. Click <span className="font-medium">New file</span>.
          </div>
        ) : null}
      </div>
    </div>
  );
}
