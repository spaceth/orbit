import Link from "next/link";

export function ArchiveShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8">
      <header className="flex flex-col gap-2 border-b border-white/15 pb-5">
        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
          Spaceth · Orbit Data Archive
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="max-w-3xl text-sm text-muted">
          Historical orbital mean-element records for Thai satellites. Ephemerides are
          generated locally in the browser and are not stored by Spaceth.
        </p>
        <nav className="text-xs text-muted">
          <Link href="/archive" className="underline-offset-2 hover:underline">
            Archive overview
          </Link>
        </nav>
      </header>
      {children}
    </main>
  );
}
