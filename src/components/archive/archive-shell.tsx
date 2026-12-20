"use client";

import Link from "next/link";

import { LocaleToggle } from "@/components/locale-toggle";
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
    <div className="relative min-h-dvh bg-background text-foreground">
      <SpaceTHLogo />
      <a
        href={backHref}
        className="round-control pressable fixed top-5 left-5 z-30 px-3 py-1 text-xs text-foreground transition-opacity hover:opacity-70 max-sm:top-14"
      >
        Visualization
      </a>
      <div className="fixed top-5 right-5 z-30 max-sm:top-14">
        <LocaleToggle />
      </div>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pt-20 pb-16 max-sm:pt-28">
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
              Historical orbital mean-element records for Thai satellites. Ephemerides are
              generated locally in the browser and are not stored by Spaceth.
            </p>
          </header>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            Historical orbital mean-element records for this satellite. Download a record as
            a CCSDS OMM file.
          </p>
        )}

        {children}
      </main>
    </div>
  );
}
