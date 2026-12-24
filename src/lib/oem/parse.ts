export interface ParsedOemState {
  epoch: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface ParsedOemSegment {
  metadata: Record<string, string>;
  comments: string[];
  states: ParsedOemState[];
}

export interface ParsedOem {
  header: Record<string, string>;
  comments: string[];
  segments: ParsedOemSegment[];
}

/** Independent, minimal CCSDS OEM KVN parser used to test serialized output. */
export function parseOemKvn(text: string): ParsedOem {
  const header: Record<string, string> = {};
  const comments: string[] = [];
  const segments: ParsedOemSegment[] = [];
  let current: ParsedOemSegment | null = null;
  let inMeta = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    if (line.startsWith("COMMENT")) {
      const text = line.slice(7).trim();
      comments.push(text);
      if (inMeta && current) {
        current.comments.push(text);
      }
      continue;
    }
    if (line === "META_START") {
      inMeta = true;
      current = { metadata: {}, comments: [], states: [] };
      continue;
    }
    if (line === "META_STOP") {
      inMeta = false;
      continue;
    }
    if (line.includes("=")) {
      const [keyword, ...rest] = line.split("=");
      const value = rest.join("=").trim();
      if (inMeta && current) {
        current.metadata[keyword.trim()] = value;
      } else {
        header[keyword.trim()] = value;
      }
      continue;
    }

    if (!current) {
      throw new Error("Ephemeris data appeared before a metadata block");
    }
    const parts = line.split(/\s+/);
    if (parts.length < 7) {
      throw new Error(`Invalid OEM state line: ${line}`);
    }
    current.states.push({
      epoch: parts[0],
      x: Number(parts[1]),
      y: Number(parts[2]),
      z: Number(parts[3]),
      vx: Number(parts[4]),
      vy: Number(parts[5]),
      vz: Number(parts[6]),
    });
    if (current.states.length === 1) {
      segments.push(current);
    }
  }

  if (!header.CCSDS_OEM_VERS) {
    throw new Error("Missing CCSDS_OEM_VERS");
  }
  return { header, comments, segments };
}
