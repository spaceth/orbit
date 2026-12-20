import type { Metadata } from "next";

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

export default function ArchiveLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh overflow-auto bg-background text-foreground">
      {children}
    </div>
  );
}
