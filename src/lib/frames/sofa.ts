import { TSOFA } from "@tsastro/tsofa";

export { TSOFA };

export type Matrix3 = number[][];
export type Vector3 = [number, number, number];

export function identityMatrix(): Matrix3 {
  const matrix = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  TSOFA.jauIr(matrix);
  return matrix;
}

export function multiplyMatrices(left: Matrix3, right: Matrix3): Matrix3 {
  return TSOFA.jauRxr(left, right);
}

export function transposeMatrix(matrix: Matrix3): Matrix3 {
  return TSOFA.jauTr(matrix);
}

export function applyMatrix(matrix: Matrix3, vector: Vector3): Vector3 {
  const result = TSOFA.jauRxp(matrix, vector);
  return [result[0], result[1], result[2]];
}

export function utcJulianDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): { djm0: number; djm1: number } {
  return TSOFA.jauDtf2d("UTC", year, month, day, hour, minute, second);
}
