"use client";

import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SpaceTHLogo } from "@/components/spaceth-logo";
import { archiveOverviewHref, visualizationHref } from "@/lib/archive/paths";

export function ArchiveShell({
  host,
  title,
  satelliteName,
  children,
}: {
  host: string;
  title?: string;
  satelliteName?: string;
  children: React.ReactNode;
}) {
  const overviewHref = archiveOverviewHref(host);
  const backHref = visualizationHref(host);

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground">
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-20 h-[4.5rem] bg-background max-sm:h-[6.75rem]"
      />
      <SpaceTHLogo />
      <a
        href={backHref}
        className="round-control pressable fixed top-5 left-5 z-30 px-3 py-1 text-xs text-foreground transition-opacity hover:opacity-70 max-sm:top-14"
      >
        Visualization
      </a>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pt-20 pb-28 max-sm:pt-28">
        <div className="glass-panel archive-panel my-auto flex flex-col gap-6 p-5">
          <nav aria-label="Breadcrumb" className="text-xs text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                {satelliteName ? (
                  <Link href={overviewHref} className="transition-colors hover:text-foreground">
                    Archive
                  </Link>
                ) : (
                  <span className="text-foreground">Archive</span>
                )}
              </li>
              {satelliteName ? (
                <>
                  <li aria-hidden className="text-muted">
                    /
                  </li>
                  <li className="text-foreground">{satelliteName}</li>
                </>
              ) : null}
            </ol>
          </nav>

          {title ? (
            <header className="flex flex-col gap-2">
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                Orbit Data Archive
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              <p className="text-sm leading-relaxed text-muted">
                Historical orbital mean-element records for Thai satellites.
              </p>
            </header>
          ) : (
            <p className="text-sm leading-relaxed text-muted">
              Historical orbital mean-element records for this satellite. Download a record as a
              CCSDS OMM file.
            </p>
          )}

          {children}
        </div>
      </main>
      <SiteFooter placement="page" />
    </div>
  );
}
