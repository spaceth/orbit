"use client";

import { usePathname } from "next/navigation";

import { ArchiveBrowser } from "@/components/archive/archive-browser";
import { ArchiveShell } from "@/components/archive/archive-shell";

function noradIdFromPath(pathname: string): number | undefined {
  const match = pathname.match(/\/(?:archive\/)?satellites\/(\d+)\/?$/);
  if (!match) return undefined;
  const noradId = Number(match[1]);
  return Number.isFinite(noradId) ? noradId : undefined;
}

export function ArchiveApp({ host }: { host: string }) {
  const pathname = usePathname();
  return (
    <ArchiveShell host={host}>
      <ArchiveBrowser host={host} initialNoradId={noradIdFromPath(pathname)} />
    </ArchiveShell>
  );
}
