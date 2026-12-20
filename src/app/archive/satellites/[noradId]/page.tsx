import { headers } from "next/headers";

import { ArchiveShell } from "@/components/archive/archive-shell";
import { SatelliteArchive } from "@/components/archive/satellite-archive";
import { getArchiveSatellite } from "@/lib/archive/registry";

export const dynamic = "force-dynamic";

export default async function ArchiveSatellitePage({
  params,
}: {
  params: Promise<{ noradId: string }>;
}) {
  const { noradId } = await params;
  const host = (await headers()).get("host") ?? "";
  const satellite = getArchiveSatellite(Number(noradId));
  return (
    <ArchiveShell
      host={host}
      satelliteName={satellite ? satellite.name : `NORAD ${noradId}`}
    >
      <SatelliteArchive noradId={noradId} />
    </ArchiveShell>
  );
}
