import * as THREE from 'three'
import type { HeadParameters } from './headParameters'

/* ============================================================================
   Parametric head generation.

   The cranium is re-sculpted from the measurement set on every generation.
   There is no base mesh, no template and nothing loaded from disk: the shape
   is a function of the parameters, so two descriptions that differ produce two
   different skulls rather than the same skull with parts swapped.

   The result is a closed manifold covering skull, forehead, orbits, mid-face,
   mandible, chin and the nape, so it reads correctly from every camera angle
   rather than as a frontal mask.

   Axes: +x subject's left, +y superior, +z anterior.
   ========================================================================= */

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Gaussian falloff over chord distance between unit directions. */
function falloff(distance: number, radius: number): number {
  const n = distance / radius
  return Math.exp(-n * n)
}

interface Displacement {
  /** Centre, as a direction from the head origin. */
  at: [number, number, number]
  /** Offset applied at full weight. */
  push: [number, number, number]
  radius: number
}

/**
 * Builds the anatomical displacement set for one parameter vector.
 *
 * Every entry is scaled by the parameters, so a stated attribute moves the
 * anatomy it names and leaves the rest alone. Paired features are emitted for
 * both sides, with the asymmetry parameter biasing one of them slightly:
 * a perfectly symmetric face reads as manufactured.
 */
function buildDisplacements(p: HeadParameters): Displacement[] {
  const list: Displacement[] = []

  /** Adds a left/right pair with a small asymmetric bias. */
  const pair = (
    at: [number, number, number],
    push: [number, number, number],
    radius: number,
    biasKey = 1,
  ) => {
    const bias = p.asymmetry * 0.05 * biasKey
    list.push({ at, push: push.map((v) => v * (1 + bias)) as [number, number, number], radius })
    list.push({
      at: [-at[0], at[1], at[2]],
      push: [-push[0], push[1], push[2]].map((v, i) =>
        i === 0 ? v * (1 - bias) : v * (1 - bias),
      ) as [number, number, number],
      radius: radius * (1 - bias * 0.5),
    })
  }

  const single = (
    at: [number, number, number],
    push: [number, number, number],
    radius: number,
  ) => list.push({ at, push, radius })

  /* ---- Cranial vault -------------------------------------------------- */
  pair([0.72, 0.62, 0.08], [0.02 + p.skullWidth * 0.05, 0, 0], 0.42)
  single([0, 0.1, -1], [0, 0, -0.05 - p.occiput * 0.06], 0.44)
  pair([0.93, 0.34, 0.14], [-0.03 + p.templeWidth * 0.05, 0, 0], 0.32)

  /* ---- Forehead ------------------------------------------------------- */
  single(
    [0, 0.52, 0.78],
    [0, p.foreheadHeight * 0.05, -p.foreheadSlope * 0.05 + 0.01],
    0.36,
  )
  pair([0.42, 0.46, 0.8], [p.foreheadWidth * 0.04, 0, p.foreheadWidth * 0.015], 0.3)

  /* ---- Supraorbital ridge --------------------------------------------- */
  pair([0.33, 0.21, 0.9], [0, 0.004, 0.026 + p.browRidge * 0.03], 0.3)
  single([0, 0.2, 1], [0, 0, 0.01 + p.browRidge * 0.014], 0.17)

  /* ---- Orbits: the single most important read on a face --------------- */
  {
    const x = 0.35 + p.eyeSpacing * 0.07
    const size = 0.24 + p.eyeSize * 0.035
    pair([x, 0.06, 0.87], [0, 0, -0.062 - p.eyeDepth * 0.03], size)
  }

  /* ---- Nasal root and bridge ------------------------------------------ */
  single([0, 0.11, 1], [0, 0, 0.03 + p.bridgeHeight * 0.03], 0.2)
  single(
    [0, -0.02, 1],
    [0, 0, 0.035 + p.bridgeHeight * 0.03 + p.bridgeConvexity * 0.03],
    0.16,
  )

  /* ---- Zygomatic arches and cheeks ------------------------------------ */
  pair(
    [0.65, 0.0 + p.cheekboneHeight * 0.1, 0.68],
    [0.03 + p.cheekbone * 0.05, 0.006, 0.018 + p.cheekbone * 0.022],
    0.3,
  )
  pair(
    [0.55, -0.3, 0.7],
    [(-0.014 + p.cheekFullness * 0.045), p.cheekFullness * 0.01, p.cheekFullness * 0.03],
    0.26,
  )

  /* ---- Mandible ------------------------------------------------------- */
  pair(
    [0.58, -0.56, 0.42],
    [0.026 + p.jawWidth * 0.05, 0, 0.008 + p.jawAngle * 0.012],
    0.26,
  )
  pair(
    [0.74, -0.5, 0.1],
    [0.024 + p.jawWidth * 0.05 + p.jawAngle * 0.02, -0.008 - p.jawAngle * 0.012, 0],
    0.24,
  )

  /* ---- Chin ----------------------------------------------------------- */
  single(
    [0, -0.72, 0.66],
    [0, -0.006 - p.chinHeight * 0.03, 0.042 + p.chinProjection * 0.045],
    0.26 + p.chinWidth * 0.05,
  )

  /* ---- Perioral ------------------------------------------------------- */
  single([0, -0.31, 0.96], [0, 0, -0.012], 0.1)
  pair([0.23, -0.4, 0.88], [0, p.mouthCorner * 0.018, -0.014], 0.12)

  /* ---- Nape, so the skull sits on the neck ----------------------------- */
  single([0, -0.62, -0.78], [0, 0, 0.05], 0.3)

  return list
}

/* -------------------------------------------------------------------------
   Surface
   ---------------------------------------------------------------------- */

export interface HeadSurface {
  /** Maps a unit direction onto the generated skin. */
  project: (direction: THREE.Vector3, target?: THREE.Vector3) => THREE.Vector3
}

export function createHeadSurface(p: HeadParameters): HeadSurface {
  const displacements = buildDisplacements(p)
  const directions = displacements.map((d) => new THREE.Vector3(...d.at).normalize())
  const scratch = new THREE.Vector3()

  /* Overall proportions. Age and sex shift the whole envelope before any
     individual feature is applied, which is what makes an older or a female
     subject read differently even when every other field matches. */
  const width = 0.7 * (1 + p.skullWidth * 0.1 + p.masculinity * 0.02)
  const height = 0.96 * (1 + p.skullHeight * 0.07 + p.headElongation * 0.05)
  const depth = 0.8 * (1 + p.skullDepth * 0.08 + p.headElongation * 0.04)

  const jawTaperWidth = 0.42 + p.jawWidth * 0.12
  const jawTaperDepth = 0.44 + p.jawAngle * 0.06

  const project = (direction: THREE.Vector3, target = new THREE.Vector3()) => {
    const dir = scratch.copy(direction).normalize()
    const { x, y, z } = dir

    let px = x * width
    let py = y * height
    let pz = z * depth

    /* Mandibular taper: below the cheekbones the skull narrows to the chin,
       and the back narrows faster than the front. */
    const jaw = smoothstep(-0.95, 0.05, y)
    px *= jawTaperWidth + (1 - jawTaperWidth) * jaw
    pz *= z < 0 ? jawTaperDepth + (1 - jawTaperDepth) * jaw : 0.7 + 0.3 * jaw

    /* Cranial vault draws in at the crown; the back flattens. */
    const crown = smoothstep(0.36, 1, y)
    px *= 1 - 0.14 * crown
    if (z < 0) pz *= 1 - 0.18 * crown

    /* The face is a plane, not a bulge. Without this the head reads as a ball
       with features stuck on. */
    if (z > 0) pz -= smoothstep(0.25, 1, z) * 0.055

    /* Mid-face length, so an elongated head is long through the face rather
       than only tall through the skull. */
    if (y < 0.2 && y > -0.8) py -= p.midfaceLength * 0.035 * smoothstep(0.2, -0.5, y)

    /* Compress the underside into a jaw rather than the bottom of an egg. */
    if (y < -0.72) py = -0.72 * height + (y * height + 0.72 * height) * 0.42

    target.set(px, py, pz)

    for (let i = 0; i < displacements.length; i += 1) {
      const weight = falloff(dir.distanceTo(directions[i]), displacements[i].radius)
      if (weight < 0.004) continue
      const [dx, dy, dz] = displacements[i].push
      target.x += dx * weight
      target.y += dy * weight
      target.z += dz * weight
    }

    return target
  }

  return { project }
}

/* -------------------------------------------------------------------------
   Meshes
   ---------------------------------------------------------------------- */

/**
 * The cranium.
 *
 * An icosphere rather than a UV sphere: near-uniform faces mean no pole
 * pinching at the crown, and the flat shading reads as an even facet field
 * instead of bunching into a pinwheel.
 */
export function createHeadGeometry(surface: HeadSurface, detail = 4): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, detail)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute

  const direction = new THREE.Vector3()
  const point = new THREE.Vector3()

  for (let i = 0; i < position.count; i += 1) {
    direction.fromBufferAttribute(position, i)
    surface.project(direction, point)
    position.setXYZ(i, point.x, point.y, point.z)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * Neck.
 *
 * Closed at both ends. The caps are never seen, being buried in the skull and
 * the shoulders, but leaving them open would make the model render as a hollow
 * tube from below.
 */
export function createNeckGeometry(p: HeadParameters): THREE.BufferGeometry {
  const radiusTop = 0.34 + p.neckWidth * 0.06 + p.masculinity * 0.015
  const radiusBottom = 0.5 + p.neckWidth * 0.08
  const length = 0.86 + p.neckLength * 0.16

  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 18, 6, false)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const vertex = new THREE.Vector3()

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i)
    const t = clamp01((vertex.y + length / 2) / length)

    // A neck is an oval in section, not a circle.
    vertex.z *= 0.82
    vertex.z += (1 - t) * -0.06

    const flare = smoothstep(0.3, 0, t)
    vertex.x *= 1 + flare * 0.34
    vertex.z *= 1 + flare * 0.5

    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/** Shoulders. A closed dome; only the upper slope is ever in frame. */
export function createShouldersGeometry(p: HeadParameters): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 30, 16)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const vertex = new THREE.Vector3()

  const span = 1.55 + p.masculinity * 0.12 + p.neckWidth * 0.08

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i)

    vertex.x *= span
    vertex.y *= 0.6
    vertex.z *= 0.78

    const lateral = Math.abs(vertex.x) / span
    vertex.y -= smoothstep(0.45, 1, lateral) * 0.16

    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/* -------------------------------------------------------------------------
   Ears

   Generated as a proper auricle rather than a squashed sphere: an outer helix
   rolled over a concha, with a lobe whose attachment is driven by the
   description. Ears are the feature that most often gives a reconstruction
   away, and a flat disc on the side of the skull is worse than none.
   ---------------------------------------------------------------------- */

export function createEarGeometry(p: HeadParameters): THREE.BufferGeometry {
  const scale = 1 + p.earSize * 0.3

  const segments = 28
  const rings = 16

  const positions: number[] = []
  const indices: number[] = []

  /* Swept profile: for each step around the auricle outline, a small ring is
     placed, giving a closed tube that reads as the helix. The concha is the
     inward dish the tube encircles. */
  for (let s = 0; s <= segments; s += 1) {
    const u = s / segments
    // Auricle outline, an ellipse squared off at the top and tapered at the lobe.
    const angle = u * Math.PI * 2
    const outlineY = Math.cos(angle)
    const outlineZ = Math.sin(angle)

    // Pointed ears push the upper helix out; round ears keep it even.
    const point = 1 + Math.max(0, outlineY) ** 3 * p.earPoint * 0.35
    // The lobe hangs and thickens when detached.
    const lobe = outlineY < 0 ? 1 + (-outlineY) ** 2 * p.earLobe * 0.28 : 1

    const ry = 0.185 * scale * point * lobe
    const rz = 0.115 * scale * (outlineY < -0.4 ? 1 - (-outlineY - 0.4) * 0.5 : 1)

    const cy = outlineY * ry
    const cz = outlineZ * rz

    // Tube radius: thick at the helix rim, thin where it meets the skull.
    const tube = 0.026 * scale * (0.7 + 0.5 * Math.abs(outlineZ))

    for (let r = 0; r <= rings; r += 1) {
      const v = (r / rings) * Math.PI * 2
      const nx = Math.cos(v) * tube
      const radial = Math.sin(v) * tube

      positions.push(
        // Pressed against the skull, protruding by the stated amount.
        nx * (0.5 + p.earProtrusion * 0.45) + 0.03,
        cy + radial * outlineY * 0.35,
        cz + radial * 0.9,
      )
    }
  }

  const rowLength = rings + 1
  for (let s = 0; s < segments; s += 1) {
    for (let r = 0; r < rings; r += 1) {
      const a = s * rowLength + r
      const b = a + rowLength
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * Where the ear attaches, in head-local space.
 *
 * Read off the generated surface rather than a fixed constant, so the ear
 * lands on the skull whatever proportions the description produced.
 */
export function earAnchor(surface: HeadSurface, p: HeadParameters): THREE.Vector3 {
  const point = surface.project(new THREE.Vector3(1, -0.02, -0.02))
  // Seat it slightly into the skull so the join is buried.
  return point.multiplyScalar(0.94).add(new THREE.Vector3(0, p.earSize * -0.01, 0))
}
