/// <reference lib="webworker" />

import { transformStatesTemeToGcrf } from "@/lib/frames/teme-gcrf";
import { generateEphemeris } from "@/lib/reconstruction/generate";
import type { GenerateOptions } from "@/lib/reconstruction/generate";
import type { SourceOmm } from "@/lib/reconstruction/types";
import { oemFilename, provenanceManifest, reproducibilityReadme, serializeOem } from "./serialize";

export interface OemWorkerRequest {
  type: "generate";
  sources: SourceOmm[];
  options: Omit<GenerateOptions, "onProgress" | "shouldCancel">;
  objectName: string;
  objectId?: string;
  noradId: number;
  softwareVersion: string;
  gitCommit?: string;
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
        self.postMessage({ type: "progress", done, total: total * 2 });
      },
      shouldCancel: () => cancelled,
    });

    const transformTotal = result.oemSegments.reduce((sum, segment) => sum + segment.states.length, 0);
    let transformedCount = 0;
    const transformedSegments = result.oemSegments.map((segment) => {
      const states = transformStatesTemeToGcrf(segment.states, {
        shouldCancel: () => cancelled,
        onProgress: (done) => {
          self.postMessage({
            type: "progress",
            done: result.states.length + transformedCount + done,
            total: result.states.length + transformTotal,
          });
        },
      });
      transformedCount += states.length;
      return { ...segment, states };
    });

    const serializeOptions = {
      objectName: event.data.objectName,
      objectId: event.data.objectId,
      method: event.data.options.method,
      stepSeconds: event.data.options.stepMs / 1000,
      sources: event.data.sources,
      segments: transformedSegments.map((segment) => segment.states),
      oemSegments: transformedSegments,
      quality: result.quality,
      extrapolated: Boolean(event.data.options.allowExtrapolation),
      softwareVersion: event.data.softwareVersion,
      gitCommit: event.data.gitCommit,
      referenceFrame: "GCRF" as const,
    };

    const oem = serializeOem(serializeOptions);
    const manifest = provenanceManifest(serializeOptions);
    const filename = oemFilename(
      event.data.objectName,
      event.data.noradId,
      event.data.options.startMs,
      event.data.options.endMs,
      event.data.options.method,
      event.data.options.stepMs / 1000,
    );

    self.postMessage({
      type: "done",
      oem,
      manifest,
      filename,
      quality: result.quality,
      packageFiles: [
        { name: "ephemeris.oem", content: oem },
        { name: filename, content: oem },
        { name: filename.replace(/\.oem$/, ".json"), content: manifest },
        { name: "provenance.json", content: manifest },
        {
          name: "source-omm.json",
          content: `${JSON.stringify(
            event.data.sources.map((source) => ({
              id: source.id,
              noradId: source.noradId,
              epoch: source.epoch,
              revision: source.revision,
              firstSeenAt: source.firstSeenAt ?? null,
              elementsHash: source.elementsHash ?? null,
              gp: source.gp,
            })),
            null,
            2,
          )}\n`,
        },
        { name: "README.txt", content: reproducibilityReadme(serializeOptions) },
      ],
    });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Generation failed",
    });
  }
};
