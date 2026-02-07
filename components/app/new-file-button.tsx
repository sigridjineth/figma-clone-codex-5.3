"use client";

import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import * as React from "react";

export function NewFileButton({ defaultName = "Untitled" }: { defaultName?: string }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function onClick() {
    setPending(true);
    try {
      const res = await fetch("/api/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: defaultName }),
      });
      const data = (await res.json().catch(() => null)) as
        | { file: { id: string } }
        | { error: string }
        | null;
      const id = data && "file" in data ? data.file.id : null;
      if (!id) return;
      router.push(`/app/files/${id}`);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <Button onClick={onClick} disabled={pending} size="md">
      {pending ? "Creating…" : "New file"}
    </Button>
  );
}
