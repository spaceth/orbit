import type { Vector3Km } from "./types";

export function add(a: Vector3Km, b: Vector3Km): Vector3Km {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Vector3Km, b: Vector3Km): Vector3Km {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a: Vector3Km, factor: number): Vector3Km {
  return { x: a.x * factor, y: a.y * factor, z: a.z * factor };
}

export function dot(a: Vector3Km, b: Vector3Km): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vector3Km, b: Vector3Km): Vector3Km {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function norm(a: Vector3Km): number {
  return Math.hypot(a.x, a.y, a.z);
}

export function normalize(a: Vector3Km): Vector3Km | null {
  const magnitude = norm(a);
  if (!(magnitude > 0)) {
    return null;
  }
  return scale(a, 1 / magnitude);
}

/** Quintic smoothstep w(u) = 6u^5 - 15u^4 + 10u^3. */
export function quinticSmoothstep(u: number): number {
  return 6 * u ** 5 - 15 * u ** 4 + 10 * u ** 3;
}

/** dw/dt = 30 u^2 (1-u)^2 / T, with T in seconds. */
export function quinticSmoothstepDerivative(u: number, durationSeconds: number): number {
  if (!(durationSeconds > 0)) {
    throw new Error("Blend interval T must be positive");
  }
  return (30 * u ** 2 * (1 - u) ** 2) / durationSeconds;
}

export function rtnComponents(
  position: Vector3Km,
  velocity: Vector3Km,
  deltaPosition: Vector3Km,
): { radialKm: number; transverseKm: number; normalKm: number } | null {
  const radial = normalize(position);
  const angular = cross(position, velocity);
  const normal = normalize(angular);
  if (!radial || !normal) {
    return null;
  }
  const transverse = cross(normal, radial);
  return {
    radialKm: dot(deltaPosition, radial),
    transverseKm: dot(deltaPosition, transverse),
    normalKm: dot(deltaPosition, normal),
  };
}
