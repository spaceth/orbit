import { ArchiveOverview } from "@/components/archive/archive-overview";
import { ArchiveShell } from "@/components/archive/archive-shell";

export const dynamic = "force-dynamic";

export default function ArchiveHomePage() {
  return (
    <ArchiveShell title="Historical OMM archive">
      <ArchiveOverview />
    </ArchiveShell>
  );
}
