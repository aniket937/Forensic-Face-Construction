import * as THREE from 'three'
import type { HeadParameters } from './headParameters'
import type { HeadSurface } from './generateHead'

/* ============================================================================
   Parametric facial features.

   Each builder returns geometry generated from the measurement set, placed by
   projecting a direction onto the generated skull, so a feature always sits on
   the skin whatever proportions the description produced.

   Nothing here is a fixed asset: changing a parameter rebuilds the geometry
   rather than swapping one prepared shape for another.
   ========================================================================= */

const TWO_PI = Math.PI * 2

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Bell centred on `at`, for shaping one band of a lofted profile. */
function bell(t: number, at: number, width: number): number {
  const n = (t - at) / width
  return Math.exp(-n * n)
}

/** A point on the generated surface, optionally lifted clear of it. */
export function onSurface(
  surface: HeadSurface,
  direction: [number, number, number],
  offset = 0,
): THREE.Vector3 {
  const dir = new THREE.Vector3(...direction).normalize()
  const point = surface.project(dir)
  if (offset !== 0) point.addScaledVector(dir, offset)
  return point
}

/* -------------------------------------------------------------------------
   Nose
   ---------------------------------------------------------------------- */

/* -------------------------------------------------------------------------
   Nose metrics

   Shared by the nose surface and the nostril placement, so the openings
   cannot drift off the shape they belong to.
   ---------------------------------------------------------------------- */

interface NoseMetrics {
  halfLength: number
  rootHalfWidth: number
  alarHalfWidth: number
  maxProjection: number
  /** Station along the loft, 0 at the root and 1 at the base, where the tip sits. */
  tipAt: number
}

function noseMetrics(p: HeadParameters): NoseMetrics {
  return {
    /* Deliberately smaller than a scaled sphere would give. A nose spans
       roughly a sixth of face height; the previous shape was close to double
       that and read as a growth rather than a feature. */
    halfLength: 0.115 * (1 + p.noseLength * 0.3),
    rootHalfWidth: 0.03 * (1 + p.bridgeHeight * 0.22),
    alarHalfWidth: 0.079 * (1 + p.noseWidth * 0.34 + p.nostrilFlare * 0.14),
    maxProjection: 0.075 * (1 + p.bridgeHeight * 0.24),
    tipAt: 0.74,
  }
}

/**
 * The nose, lofted rather than scaled.
 *
 * Cross-sections are stacked from the nasal root down to the base, each an
 * arc whose width, forward reach and vertical offset are read from the
 * description. That gives a real dorsum narrowing to a tip, alar wings that
 * flare only at the bottom, and an underside the nostrils can open into.
 *
 * Closed at both ends, so the mesh stays manifold and renders correctly from
 * below as well as head on.
 */
export function createNoseGeometry(p: HeadParameters): THREE.BufferGeometry {
  const m = noseMetrics(p)

  const stations = 20
  const radial = 24

  const positions: number[] = []
  const indices: number[] = []

  const ringStart = 1 // vertex 0 is the root cap centre

  // Root cap centre, flush with the face.
  positions.push(0, m.halfLength, 0)

  for (let i = 0; i <= stations; i += 1) {
    const t = i / stations

    let y = m.halfLength * (1 - 2 * t)

    /* Width: narrow through the bridge, opening into the alar wings only
       near the base, with a shallow supra-alar groove above them. */
    let halfWidth =
      m.rootHalfWidth + (m.alarHalfWidth - m.rootHalfWidth) * smoothstep(0.12, 0.94, t)
    halfWidth *= 1 - 0.07 * bell(t, 0.6, 0.12)
    // A bulbous tip widens here; a pointed one narrows.
    halfWidth *= 1 + p.noseTip * 0.14 * bell(t, m.tipAt, 0.16)

    /* Forward reach: nothing at the root, peaking at the tip, then drawing
       back under the base. */
    let front =
      t < m.tipAt
        ? m.maxProjection * Math.pow(smoothstep(0, m.tipAt, t), 0.85)
        : m.maxProjection * (1 - smoothstep(m.tipAt, 1, t) * 0.58)

    // Convex reads as aquiline, concave as a scooped or snub dorsum.
    front += p.bridgeConvexity * 0.02 * bell(t, 0.42, 0.2)
    front = Math.max(0.004, front)

    // An upturned tip lifts the lower third; a drooping one carries it down.
    y += p.noseTip * 0.016 * smoothstep(0.55, 1, t)

    const centreZ = front / 2
    const radiusZ = front / 2

    for (let j = 0; j < radial; j += 1) {
      const angle = (j / radial) * TWO_PI
      positions.push(
        halfWidth * Math.sin(angle),
        y,
        centreZ + radiusZ * Math.cos(angle),
      )
    }
  }

  const baseCentre = ringStart + (stations + 1) * radial
  positions.push(0, -m.halfLength + p.noseTip * 0.016, m.maxProjection * 0.2)

  // Side wall.
  for (let i = 0; i < stations; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const next = (j + 1) % radial
      const a = ringStart + i * radial + j
      const b = ringStart + i * radial + next
      const c = ringStart + (i + 1) * radial + j
      const d = ringStart + (i + 1) * radial + next
      indices.push(a, c, b, b, c, d)
    }
  }

  // Caps, so the mesh is closed.
  for (let j = 0; j < radial; j += 1) {
    const next = (j + 1) % radial
    indices.push(0, ringStart + next, ringStart + j)
    const last = ringStart + stations * radial
    indices.push(baseCentre, last + j, last + next)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/* -------------------------------------------------------------------------
   Nostrils

   Rendered as dark recesses seated into the underside of the nose rather
   than cut through it. A boolean subtraction would leave an open mesh and a
   rim of back faces; a recessed pocket in near-black reads as an opening from
   every angle it can actually be seen from, and keeps the nose manifold.
   ---------------------------------------------------------------------- */

export function createNostrilGeometry(p: HeadParameters): THREE.BufferGeometry {
  const m = noseMetrics(p)

  const geometry = new THREE.SphereGeometry(1, 16, 12)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const vertex = new THREE.Vector3()

  // A teardrop: wider at the back, tapering toward the tip of the nose.
  const width = m.alarHalfWidth * 0.42
  const depth = m.halfLength * 0.3
  const reach = m.maxProjection * 0.52

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i)

    vertex.x *= width
    vertex.y *= depth
    vertex.z *= reach

    // Taper the forward end so the opening narrows toward the columella.
    const forward = Math.max(0, vertex.z / reach)
    vertex.x *= 1 - forward * 0.42

    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/** Where each nostril sits, in the nose's own local space. */
export function nostrilAnchor(p: HeadParameters): [number, number, number] {
  const m = noseMetrics(p)
  return [
    m.alarHalfWidth * 0.5,
    -m.halfLength * 0.82 + p.noseTip * 0.014,
    m.maxProjection * 0.34,
  ]
}

/* -------------------------------------------------------------------------
   Lips
   ---------------------------------------------------------------------- */

export function createLipsGeometry(p: HeadParameters): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 32, 20)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const vertex = new THREE.Vector3()

  const halfWidth = 0.19 * (1 + p.mouthWidth * 0.32)

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i)

    const upper = vertex.y > 0
    const fullness = upper ? p.lipUpper : p.lipLower

    vertex.x *= halfWidth
    vertex.y *= 0.055 * (1 + fullness * 0.55)
    vertex.z *= 0.055 * (1 + fullness * 0.45)

    const lateral = Math.abs(vertex.x) / halfWidth
    vertex.y *= 1 - lateral * 0.55
    vertex.z *= 1 - lateral * 0.6

    // The seam between the lips.
    if (Math.abs(vertex.y) < 0.012) vertex.z *= 0.86

    // Corners lift or fall with the expression.
    vertex.y += lateral * lateral * p.mouthCorner * 0.03

    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/* -------------------------------------------------------------------------
   Eyes
   ---------------------------------------------------------------------- */

export function createScleraGeometry(p: HeadParameters): THREE.BufferGeometry {
  const radius = 0.104 * (1 + p.eyeSize * 0.16)
  const geometry = new THREE.SphereGeometry(radius, 20, 16)
  geometry.scale(1, 0.94, 0.88)
  return geometry
}

export function createIrisGeometry(p: HeadParameters): THREE.BufferGeometry {
  const radius = 0.103 * (1 + p.eyeSize * 0.16)
  const geometry = new THREE.SphereGeometry(radius, 18, 12, 0, TWO_PI, 0, 0.52)
  geometry.rotateX(Math.PI / 2)
  return geometry
}

export function createPupilGeometry(p: HeadParameters): THREE.BufferGeometry {
  const radius = 0.104 * (1 + p.eyeSize * 0.16)
  const geometry = new THREE.SphereGeometry(radius, 14, 10, 0, TWO_PI, 0, 0.26)
  geometry.rotateX(Math.PI / 2)
  return geometry
}

/**
 * Eyelid shell.
 *
 * The reason a generated face reads as a person rather than as a mask with
 * beads pressed into it. Aperture narrows with a squint and with age.
 */
export function createEyelidGeometry(
  which: 'upper' | 'lower',
  p: HeadParameters,
): THREE.BufferGeometry {
  const aperture = 0.16 - p.eyeSize * 0.13 + Math.max(0, p.age) * 0.06
  const thetaLength = which === 'upper' ? 1.14 + aperture : 0.6 + aperture * 0.5
  const thetaStart = which === 'upper' ? 0 : Math.PI - (0.6 + aperture * 0.5)

  const radius = 0.12 * (1 + p.eyeSize * 0.16)
  const geometry = new THREE.SphereGeometry(radius, 20, 12, 0, TWO_PI, thetaStart, thetaLength)
  geometry.scale(1, 0.96, 0.94)
  return geometry
}

/* -------------------------------------------------------------------------
   Eyebrows
   ---------------------------------------------------------------------- */

export function createEyebrowGeometry(p: HeadParameters): THREE.BufferGeometry {
  const arc = 1.2 + p.browArch * 0.5
  const tube = 0.017 * (1 + p.browThickness * 0.7)
  const radius = 0.11 * (1 + p.eyeSize * 0.12)

  const geometry = new THREE.TorusGeometry(radius, tube, 8, 22, arc)
  geometry.rotateZ(Math.PI / 2 - arc / 2)
  geometry.scale(1.18, 0.62 + p.browArch * 0.2, 0.5)
  return geometry
}

/* -------------------------------------------------------------------------
   Hair

   A cap projected onto the generated skull and lifted by the stated volume,
   so it follows whatever cranium the description produced rather than assuming
   a fixed head.
   ---------------------------------------------------------------------- */

export function createHairGeometry(
  surface: HeadSurface,
  p: HeadParameters,
): THREE.BufferGeometry | null {
  if (p.hairLength <= 0.02) return null

  /* How far down the skull the cap comes, per direction.

     A plain spherical cap cannot express this: it descends the same distance
     all the way round, so it comes down the face as far as it comes down the
     nape and the forehead ends up wearing the hair colour. The extent is read
     from the azimuth instead. The front stops at the hairline; the sides carry
     past the temples and the back continues down the nape.

     The brow anchor sits at roughly 1.36 rad from the crown, so a hairline at
     1.0 leaves a forehead at every length. Length lengthens the back and sides
     only, because growing hair out does not move the hairline. */
  const nape = 1.44 + p.hairLength * 0.46
  const temple = 1.26 + p.hairLength * 0.3
  // A receding hairline lifts with age.
  const hairline = 1.0 - Math.max(0, p.age) * 0.13

  const lift = 0.022 + p.hairVolume * 0.06
  const fall = Math.max(0, p.hairLength - 0.45) * 0.6

  /** Cap extent for one azimuth, given its forward and lateral components. */
  const extentAt = (forward: number, lateral: number) => {
    const front = Math.max(0, forward)
    const back = Math.max(0, -forward)
    return (
      temple +
      (hairline - temple) * Math.pow(front, 1.35) +
      (nape - temple) * Math.pow(back, 1.2) +
      // A parting carries the hairline lower over one temple than the other.
      p.hairParting * 0.05 * front * lateral
    )
  }

  const rows = 20
  const segments = 36

  const positions: number[] = []
  const indices: number[] = []

  const direction = new THREE.Vector3()
  const point = new THREE.Vector3()

  for (let i = 0; i <= rows; i += 1) {
    const v = i / rows

    for (let j = 0; j <= segments; j += 1) {
      const phi = (j / segments) * TWO_PI
      const sinPhi = Math.sin(phi)
      const cosPhi = Math.cos(phi)

      // phi 0 faces forward, so cos(phi) is how frontal this column is.
      const theta = extentAt(cosPhi, sinPhi) * v
      const sinTheta = Math.sin(theta)

      direction.set(sinTheta * sinPhi, Math.cos(theta), sinTheta * cosPhi)
      surface.project(direction, point)

      /* Taper to nothing at the rim so the cap meets the skin rather than
         ending in a visible shelf. A hair's width of lift is kept so the two
         surfaces do not fight for the same depth. */
      const edge = 1 - smoothstep(0.82, 1, v)
      point.addScaledVector(direction, Math.max(0.0015, lift * edge))

      // Length falling behind the head.
      if (fall > 0 && direction.z < 0 && direction.y < 0.2) {
        const weight = Math.min(1, -direction.z) * (1 - Math.max(0, direction.y) / 0.2)
        point.y -= fall * weight
        point.z -= fall * 0.22 * weight
      }

      positions.push(point.x, point.y, point.z)
    }
  }

  const stride = segments + 1

  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1

      // The first row is the crown: every column shares it, so half of each
      // quad there is degenerate.
      if (i > 0) indices.push(a, c, b)
      indices.push(b, c, d)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/* -------------------------------------------------------------------------
   Beard
   ---------------------------------------------------------------------- */

export function createBeardGeometry(
  surface: HeadSurface,
  p: HeadParameters,
): THREE.BufferGeometry | null {
  if (p.beardDensity <= 0.02) return null

  /* The cheek line.

     A band of constant height would run straight across the face at the level
     of whatever it starts at, covering the eyes and nose. Facial hair does not
     grow that way: it stops under the lower lip at the centre and climbs the
     cheek to meet the sideburn in front of the ear. Both edges are therefore
     read from the azimuth, as they are for the hair.

     The lip anchor sits at roughly 1.99 rad from the crown, so a centre edge
     just past 2.0 meets the mouth without swallowing it. Density raises the
     cheek line rather than lowering the whole band. */
  const centreTop = 2.1 - p.beardDensity * 0.06
  const sideburnTop = 1.36 - p.beardDensity * 0.12
  const centreBottom = 2.5 + p.beardLength * 0.26
  const sideBottom = 2.34

  // Reaches the ear, which sits at about 1.59 rad of azimuth.
  const phiMax = 1.58

  const lift = 0.008 + p.beardLength * 0.04
  const drop = Math.max(0, p.beardLength - 0.4) * 0.18

  const rows = 16
  const segments = 30

  const positions: number[] = []
  const indices: number[] = []

  const direction = new THREE.Vector3()
  const point = new THREE.Vector3()

  for (let i = 0; i <= rows; i += 1) {
    const v = i / rows

    for (let j = 0; j <= segments; j += 1) {
      const phi = (j / segments - 0.5) * 2 * phiMax
      const sinPhi = Math.sin(phi)
      const cosPhi = Math.cos(phi)

      /* How far round from the chin this column is. The cheek line holds low
         past the corner of the mouth, then climbs. */
      const t = Math.abs(phi) / phiMax
      const climb = smoothstep(0.15, 0.95, t)

      const top = centreTop + (sideburnTop - centreTop) * climb
      const bottom = centreBottom + (sideBottom - centreBottom) * t

      const theta = top + (bottom - top) * v
      const sinTheta = Math.sin(theta)

      direction.set(sinTheta * sinPhi, Math.cos(theta), sinTheta * cosPhi)
      surface.project(direction, point)

      // Fade the bulk at the upper edge so it does not sit on the cheek as a
      // hard rim.
      const edge = smoothstep(0, 0.22, v)
      point.addScaledVector(direction, Math.max(0.0015, lift * edge))

      // Length hanging below the chin.
      if (drop > 0 && direction.y < -0.35) {
        point.y -= drop * Math.min(1, (-direction.y - 0.35) / 0.5)
      }

      positions.push(point.x, point.y, point.z)
    }
  }

  const stride = segments + 1

  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/* -------------------------------------------------------------------------
   Moustache
   ---------------------------------------------------------------------- */

export function createMoustacheGeometry(p: HeadParameters): THREE.BufferGeometry | null {
  if (p.moustache <= 0.02) return null

  const geometry = new THREE.SphereGeometry(1, 24, 14)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const vertex = new THREE.Vector3()

  const halfWidth = 0.145 * (1 + p.mouthWidth * 0.25)
  const thickness = 0.03 * (0.6 + p.moustache * 0.9)

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i)

    vertex.x *= halfWidth
    vertex.y *= thickness
    vertex.z *= 0.05

    const lateral = Math.abs(vertex.x) / halfWidth
    vertex.y -= lateral * lateral * 0.03 * p.moustache
    vertex.z *= 1 - lateral * 0.4

    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/* -------------------------------------------------------------------------
   Spectacles
   ---------------------------------------------------------------------- */

export function createLensRimGeometry(p: HeadParameters): THREE.BufferGeometry {
  const radius = 0.14 * (1 + p.eyeSize * 0.12)
  const geometry = new THREE.TorusGeometry(radius, 0.011, 8, 26)
  geometry.scale(1, 0.86, 1)
  return geometry
}

export function createLensGeometry(p: HeadParameters): THREE.BufferGeometry {
  const radius = 0.14 * (1 + p.eyeSize * 0.12)
  const geometry = new THREE.CircleGeometry(radius, 26)
  geometry.scale(1, 0.86, 1)
  return geometry
}

export const createBridgeGeometry = () => new THREE.CylinderGeometry(0.009, 0.009, 0.17, 8)
export const createTempleGeometry = () => new THREE.BoxGeometry(0.62, 0.014, 0.011)

/* -------------------------------------------------------------------------
   Landmarks

   Measurement markers, read off the generated surface so they follow whatever
   anatomy the description produced.
   ---------------------------------------------------------------------- */

const LANDMARK_DIRECTIONS: [number, number, number][] = [
  [0, 0.3, 0.95],
  [0, -0.13, 1],
  [0, -0.46, 0.92],
  [0, -0.74, 0.62],
  [0.26, 0.08, 0.93],
  [-0.26, 0.08, 0.93],
  [0.52, 0.09, 0.82],
  [-0.52, 0.09, 0.82],
  [0.33, 0.22, 0.88],
  [-0.33, 0.22, 0.88],
  [0.7, -0.02, 0.64],
  [-0.7, -0.02, 0.64],
  [0.7, -0.56, 0.3],
  [-0.7, -0.56, 0.3],
]

export function createLandmarkGeometry(surface: HeadSurface): THREE.BufferGeometry {
  const positions = new Float32Array(LANDMARK_DIRECTIONS.length * 3)

  LANDMARK_DIRECTIONS.forEach((direction, index) => {
    const point = onSurface(surface, direction, 0.012)
    positions[index * 3] = point.x
    positions[index * 3 + 1] = point.y
    positions[index * 3 + 2] = point.z
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  return geometry
}
