/* ============================================================================
   Facial landmark lattice - 2D reference geometry.

   A hand-authored, front-facing landmark topology in a 100 × 120 coordinate
   space (chin at y≈109, crown at y≈10). Loosely follows the anthropometric
   point set a reconstruction pipeline would produce, reduced to the subset
   that still reads as a face at small sizes.

   Coordinates are authored rather than generated so the mesh is symmetric,
   evenly spaced and free of the accidental crossings a triangulation would
   introduce. Edges are indices into POINTS.
   ========================================================================= */

export interface LatticePoint {
  x: number
  y: number
  /** Anchor points carry a larger, brighter node. */
  anchor?: boolean
}

/* -- Cranium arc: 0-6 ----------------------------------------------------- */
const CRANIUM: LatticePoint[] = [
  { x: 14, y: 44 },
  { x: 17, y: 31 },
  { x: 26, y: 20 },
  { x: 38, y: 12 },
  { x: 50, y: 9, anchor: true },
  { x: 62, y: 12 },
  { x: 74, y: 20 },
]

/* -- Jaw contour, left temple → chin → right temple: 7-23 ---------------- */
const JAW: LatticePoint[] = [
  { x: 83, y: 31 },
  { x: 86, y: 44 },
  { x: 85, y: 56 },
  { x: 83, y: 67 },
  { x: 79, y: 78 },
  { x: 74, y: 88 },
  { x: 67, y: 96 },
  { x: 59, y: 104 },
  { x: 50, y: 108, anchor: true },
  { x: 41, y: 104 },
  { x: 33, y: 96 },
  { x: 26, y: 88 },
  { x: 21, y: 78 },
  { x: 17, y: 67 },
  { x: 15, y: 56 },
]

/* -- Brows: 24-31 --------------------------------------------------------- */
const BROWS: LatticePoint[] = [
  { x: 24, y: 43 },
  { x: 31, y: 38, anchor: true },
  { x: 39, y: 37 },
  { x: 45, y: 40 },
  { x: 55, y: 40 },
  { x: 61, y: 37 },
  { x: 69, y: 38, anchor: true },
  { x: 76, y: 43 },
]

/* -- Orbits: 32-43 -------------------------------------------------------- */
const EYES: LatticePoint[] = [
  { x: 27, y: 50 },
  { x: 31, y: 46 },
  { x: 37, y: 46 },
  { x: 41, y: 50, anchor: true },
  { x: 37, y: 54 },
  { x: 31, y: 54 },
  { x: 59, y: 50, anchor: true },
  { x: 63, y: 46 },
  { x: 69, y: 46 },
  { x: 73, y: 50 },
  { x: 69, y: 54 },
  { x: 63, y: 54 },
]

/* -- Nasal ridge and base: 44-52 ----------------------------------------- */
const NOSE: LatticePoint[] = [
  { x: 50, y: 45 },
  { x: 50, y: 54 },
  { x: 50, y: 62 },
  { x: 50, y: 70, anchor: true },
  { x: 43, y: 73 },
  { x: 46, y: 75 },
  { x: 50, y: 76 },
  { x: 54, y: 75 },
  { x: 57, y: 73 },
]

/* -- Mouth: 53-60 --------------------------------------------------------- */
const MOUTH: LatticePoint[] = [
  { x: 39, y: 86, anchor: true },
  { x: 44, y: 83 },
  { x: 50, y: 84 },
  { x: 56, y: 83 },
  { x: 61, y: 86, anchor: true },
  { x: 56, y: 90 },
  { x: 50, y: 91 },
  { x: 44, y: 90 },
]

/* -- Cheek / zygomatic structure: 61-64 ---------------------------------- */
const CHEEKS: LatticePoint[] = [
  { x: 28, y: 64 },
  { x: 72, y: 64 },
  { x: 34, y: 78 },
  { x: 66, y: 78 },
]

export const POINTS: LatticePoint[] = [
  ...CRANIUM,
  ...JAW,
  ...BROWS,
  ...EYES,
  ...NOSE,
  ...MOUTH,
  ...CHEEKS,
]

const C = 0 // cranium base index
const J = CRANIUM.length // 7
const B = J + JAW.length // 22
const E = B + BROWS.length // 30
const N = E + EYES.length // 42
const M = N + NOSE.length // 51
const K = M + MOUTH.length // 59

/** Builds a chain of edges through consecutive indices. */
const chain = (start: number, count: number, close = false): [number, number][] => {
  const edges: [number, number][] = []
  for (let i = 0; i < count - 1; i += 1) edges.push([start + i, start + i + 1])
  if (close) edges.push([start + count - 1, start])
  return edges
}

export const EDGES: [number, number][] = [
  /* Silhouette - cranium arc flowing straight into the jaw contour. */
  ...chain(C, CRANIUM.length + JAW.length),
  [J + JAW.length - 1, C], // close left temple back to arc start

  /* Features */
  ...chain(B, 4), // left brow
  ...chain(B + 4, 4), // right brow
  ...chain(E, 6, true), // left orbit
  ...chain(E + 6, 6, true), // right orbit
  ...chain(N, 4), // nasal ridge
  ...chain(N + 4, 5), // nasal base
  ...chain(M, MOUTH.length, true), // mouth loop

  /* Structural ties - these are what turn a set of outlines into a mesh. */
  [C, B], // temple → brow tail
  [J + 1, B + 7], // right temple → brow tail
  [B, E], // brow → orbit
  [B + 3, E + 3],
  [B + 4, E + 6],
  [B + 7, E + 9],
  [B + 3, N], // brow inner → nasal root
  [B + 4, N],
  [E + 3, N + 1], // orbit inner → ridge
  [E + 6, N + 1],
  [E, K], // orbit outer → cheekbone
  [E + 9, K + 1],
  [J + 7, K], // jaw → cheekbone
  [J + 8, K + 1],
  [K, N + 4], // cheekbone → nasal base
  [K + 1, N + 8],
  [K, K + 2], // cheekbone → jawline mid
  [K + 1, K + 3],
  [K + 2, M], // jawline mid → mouth corner
  [K + 3, M + 4],
  [N + 4, M], // nasal base → mouth corner
  [N + 8, M + 4],
  [N + 6, M + 2], // subnasal → philtrum
  [M + 6, J + 8], // lower lip → chin
  [K + 2, J + 9],
  [K + 3, J + 7],
]

/** Landmarks the design treats as "measured" - rendered brighter and larger. */
export const ANCHORS = POINTS.reduce<number[]>((acc, point, index) => {
  if (point.anchor) acc.push(index)
  return acc
}, [])
