import { NextResponse } from "next/server";

import { resolveOmmForTracker } from "@/lib/archive/omm-source";

export const revalidate = 3600;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await resolveOmmForTracker(id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.omm);
}
