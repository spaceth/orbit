import type { Metadata } from "next";
import { headers } from "next/headers";

import { ArchiveApp } from "@/components/archive/archive-app";
import { LocaleProvider } from "@/components/locale-provider";

export const metadata: Metadata = {
  title: "Orbit Data Archive — Spaceth",
  description:
    "Unlisted historical archive of Thai satellite orbital mean elements, with local OEM reconstruction.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export default async function ArchiveLayout({ children }: { children: React.ReactNode }) {
  const host = (await headers()).get("host") ?? "";
  return (
    <LocaleProvider forcedLocale="en">
      <div className="archive-scroll h-dvh overflow-hidden bg-background text-foreground">
        <ArchiveApp host={host} />
        {children}
      </div>
    </LocaleProvider>
  );
}
