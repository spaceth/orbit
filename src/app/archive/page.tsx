import { headers } from "next/headers";

import { ArchiveOverview } from "@/components/archive/archive-overview";
import { ArchiveShell } from "@/components/archive/archive-shell";

export const dynamic = "force-dynamic";

export default async function ArchiveHomePage() {
  const host = (await headers()).get("host") ?? "";
  return (
    <ArchiveShell host={host} title="Historical OMM archive">
      <ArchiveOverview host={host} />
    </ArchiveShell>
  );
}
