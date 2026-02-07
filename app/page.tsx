import { LogoMark, LogoType } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSessionTokenFromCookies } from "@/lib/server-session";
import { verifySession } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function Home() {
  const token = await getSessionTokenFromCookies();
  const userId = token ? await verifySession(token).catch(() => null) : null;
  if (userId) redirect("/app");

  return (
    <div className="min-h-full">
      <header className="mx-auto max-w-6xl px-6 pt-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 shadow-[0_18px_40px_rgba(20,16,10,0.10)]">
              <LogoMark />
            </div>
            <LogoType className="text-xl" />
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/signup">
              <Button variant="solid" size="sm">
                Start free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-14">
        <div className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <section>
            <h1 className="font-[var(--font-display)] text-[clamp(2.6rem,5vw,4.1rem)] leading-[0.95] tracking-tight text-[var(--ink)]">
              Design files that feel like paper,
              <br />
              but sync like code.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[color:rgba(21,19,15,0.72)]">
              Figment is a CanvasKit-powered collaborative editor: fast vector
              primitives, live cursors, instant share links, and exports you can
              actually ship.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/signup">
                <Button size="lg">Create an account</Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  I already have one
                </Button>
              </Link>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              <Card className="p-5">
                <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                  RENDERER
                </div>
                <div className="mt-2 text-lg font-semibold text-[var(--ink)]">
                  CanvasKit (Skia)
                </div>
                <p className="mt-2 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
                  Crisp strokes, real text APIs, and GPU-backed rendering.
                </p>
              </Card>

              <Card className="p-5">
                <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                  COLLAB
                </div>
                <div className="mt-2 text-lg font-semibold text-[var(--ink)]">
                  Yjs live sync
                </div>
                <p className="mt-2 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
                  Multi-cursor presence + offline-first document state.
                </p>
              </Card>

              <Card className="p-5">
                <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                  OUTPUT
                </div>
                <div className="mt-2 text-lg font-semibold text-[var(--ink)]">
                  PNG export
                </div>
                <p className="mt-2 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
                  Render exact pixels from the same engine you edit with.
                </p>
              </Card>
            </div>
          </section>

          <aside className="lg:pt-3">
            <Card className="relative overflow-hidden p-6">
              <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(0,183,168,0.18),transparent_55%),linear-gradient(210deg,rgba(226,76,47,0.14),transparent_60%)]" />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                    DEMO SURFACE
                  </div>
                  <div className="rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.55)] px-3 py-1 text-xs text-[color:rgba(21,19,15,0.7)]">
                    100%
                  </div>
                </div>

                <div className="mt-5 aspect-[4/3] rounded-3xl border border-[color:rgba(28,22,12,0.14)] bg-[color:rgba(255,255,255,0.52)] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                  <div className="relative h-full w-full overflow-hidden rounded-3xl">
                    <div className="absolute left-6 top-7 h-20 w-24 rounded-2xl bg-[color:rgba(0,183,168,0.22)] ring-1 ring-[color:rgba(0,183,168,0.35)] shadow-[0_18px_45px_rgba(0,183,168,0.14)]" />
                    <div className="absolute left-16 top-20 h-16 w-36 rounded-[2.25rem] bg-[color:rgba(31,111,235,0.14)] ring-1 ring-[color:rgba(31,111,235,0.26)] shadow-[0_20px_50px_rgba(31,111,235,0.12)]" />
                    <div className="absolute right-10 top-10 h-28 w-28 rounded-full bg-[color:rgba(226,76,47,0.18)] ring-1 ring-[color:rgba(226,76,47,0.28)] shadow-[0_22px_55px_rgba(226,76,47,0.13)]" />

                    <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-[color:rgba(28,22,12,0.14)] bg-[color:rgba(255,255,255,0.55)] px-4 py-3 text-sm text-[color:rgba(21,19,15,0.72)] shadow-[0_18px_45px_rgba(20,16,10,0.10)]">
                      <span className="font-medium text-[var(--ink)]">
                        Try it locally:
                      </span>{" "}
                      sign up, create a file, and open a second tab for live
                      cursors.
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 text-xs text-[color:rgba(21,19,15,0.58)]">
                  <span>Pointer tools, layers, properties</span>
                  <span className="font-mono">CanvasKit + Yjs</span>
                </div>
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
}
