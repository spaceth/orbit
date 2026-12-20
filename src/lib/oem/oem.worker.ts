/// <reference lib="webworker" />

import { generateEphemeris } from "@/lib/reconstruction/generate";
import type { GenerateOptions } from "@/lib/reconstruction/generate";
import type { SourceOmm } from "@/lib/reconstruction/types";
import { oemFilename, provenanceManifest, serializeOem } from "./serialize";

export interface OemWorkerRequest {
  type: "generate";
  sources: SourceOmm[];
  options: Omit<GenerateOptions, "onProgress" | "shouldCancel">;
  objectName: string;
  objectId?: string;
  noradId: number;
  softwareVersion: string;
}

let cancelled = false;

self.onmessage = (event: MessageEvent<OemWorkerRequest | { type: "cancel" }>) => {
  if (event.data.type === "cancel") {
    cancelled = true;
    return;
  }

  cancelled = false;
  try {
    const result = generateEphemeris(event.data.sources, {
      ...event.data.options,
      onProgress: (done, total) => {
        self.postMessage({ type: "progress", done, total });
      },
      shouldCancel: () => cancelled,
    });

    const oem = serializeOem({
      objectName: event.data.objectName,
      objectId: event.data.objectId,
      method: event.data.options.method,
      stepSeconds: event.data.options.stepMs / 1000,
      sources: event.data.sources,
      segments: result.segments,
      quality: result.quality,
      extrapolated: Boolean(event.data.options.allowExtrapolation),
      softwareVersion: event.data.softwareVersion,
    });

    const manifest = provenanceManifest({
      objectName: event.data.objectName,
      objectId: event.data.objectId,
      method: event.data.options.method,
      stepSeconds: event.data.options.stepMs / 1000,
      sources: event.data.sources,
      segments: result.segments,
      quality: result.quality,
      extrapolated: Boolean(event.data.options.allowExtrapolation),
      softwareVersion: event.data.softwareVersion,
    });

    self.postMessage({
      type: "done",
      oem,
      manifest,
      filename: oemFilename(
        event.data.objectName,
        event.data.noradId,
        event.data.options.startMs,
        event.data.options.endMs,
        event.data.options.method,
        event.data.options.stepMs / 1000,
      ),
      quality: result.quality,
    });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Generation failed",
    });
  }
};
