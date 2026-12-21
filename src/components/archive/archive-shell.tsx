"use client";

import { SiteFooter } from "@/components/site-footer";
import { SpaceTHLogo } from "@/components/spaceth-logo";
import { visualizationHref } from "@/lib/archive/paths";

export function ArchiveShell({
  host,
  children,
}: {
  host: string;
  title?: string;
  satelliteName?: string;
  children: React.ReactNode;
}) {
  const backHref = visualizationHref(host);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <div aria-hidden className="fixed inset-x-0 top-0 z-20 h-[4.5rem] bg-background" />
      <SpaceTHLogo />
      <a
        href={backHref}
        className="round-control pressable fixed top-5 left-5 z-30 px-3 py-1 text-xs text-foreground transition-opacity hover:opacity-70 max-sm:top-[1.15rem] max-sm:left-3 max-sm:px-2 max-sm:py-0.5 max-sm:text-[10px] max-[22.5rem]:left-2 max-[22.5rem]:px-1.5 max-[22.5rem]:text-[9px]"
      >
        Visualization
      </a>

      <main className="flex min-h-0 w-full flex-1 flex-col px-5 pt-20 pb-12 md:px-8">
        <div className="glass-panel archive-panel flex min-h-0 w-full flex-1 flex-col overflow-hidden p-4 md:p-5">
          <div className="mb-4 hidden shrink-0 items-baseline justify-between gap-3 md:flex">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">Archive</p>
            <p className="text-xs text-muted">Historical orbital mean elements</p>
          </div>
          {children}
        </div>
      </main>
      <SiteFooter placement="page" />
    </div>
  );
}
