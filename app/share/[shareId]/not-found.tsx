import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogoMark, LogoType } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <div className="min-h-full px-6 py-12">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 shadow-[0_18px_40px_rgba(20,16,10,0.10)]">
            <LogoMark />
          </div>
          <LogoType className="text-xl" />
        </div>

        <Card className="mt-10 p-7">
          <h1 className="font-[var(--font-display)] text-3xl tracking-tight text-[var(--ink)]">
            This share link is gone.
          </h1>
          <p className="mt-3 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
            Either the file was unshared, or the link is invalid.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/" className="sm:flex-1">
              <Button className="w-full">Home</Button>
            </Link>
            <Link href="/login" className="sm:flex-1">
              <Button variant="outline" className="w-full">
                Sign in
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

