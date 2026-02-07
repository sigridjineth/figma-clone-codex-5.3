import { LogoMark, LogoType } from "@/components/brand/logo";
import { Card } from "@/components/ui/card";
import Link from "next/link";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-full px-6 py-12">
      <div className="mx-auto max-w-md">
        <Link href="/" className="mx-auto flex w-fit items-center gap-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 shadow-[0_18px_40px_rgba(20,16,10,0.10)]">
            <LogoMark />
          </div>
          <LogoType className="text-xl" />
        </Link>

        <Card className="mt-10 p-7">
          <h1 className="font-[var(--font-display)] text-3xl leading-none tracking-tight text-[var(--ink)]">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
            {subtitle}
          </p>
          <div className="mt-6">{children}</div>
        </Card>

        <p className="mt-6 text-center text-xs text-[color:rgba(21,19,15,0.56)]">
          This is a local-first demo stack: SQLite + Prisma, Yjs via WebSockets,
          CanvasKit rendering.
        </p>
      </div>
    </div>
  );
}

