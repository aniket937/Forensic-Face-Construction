import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Group, Mesh, PointLight } from 'three'
import type { HeadParameters } from './headParameters'
import {
  createEarGeometry,
  createHeadGeometry,
  createHeadSurface,
  createNeckGeometry,
  createShouldersGeometry,
  earAnchor,
} from './generateHead'
import {
  createBeardGeometry,
  createBridgeGeometry,
  createEyebrowGeometry,
  createEyelidGeometry,
  createHairGeometry,
  createIrisGeometry,
  createLandmarkGeometry,
  createLensGeometry,
  createLensRimGeometry,
  createLipsGeometry,
  createMoustacheGeometry,
  createNoseGeometry,
  createNostrilGeometry,
  createPupilGeometry,
  createScleraGeometry,
  nostrilAnchor,
  onSurface,
} from './generateFeatures'
import { ASSEMBLY_STEPS } from './assembly'
import type { AssemblyStep } from './assembly'

/* ============================================================================
   HeadScene

   Renders a generated head. Nothing is loaded: every mesh in the scene is
   built from the parameter set, and rebuilt when the parameters change.

   All geometry for one description is produced in a single `useMemo` keyed on
   the parameters, so scrubbing the assembly animation, orbiting the camera or
   re-rendering for any other reason never re-sculpts the skull.
   ========================================================================= */

function damp(current: number, target: number, lambda: number, delta: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * delta))
}

/** How far each feature rises into place as it is applied. */
const RISE: Partial<Record<AssemblyStep, number>> = {
  eyes: 0.045,
  eyebrows: 0.04,
  nose: 0.03,
  lips: 0.025,
  hair: 0.06,
  beard: 0.03,
  moustache: 0.02,
  glasses: 0.05,
  ears: 0.04,
}

export interface HeadSceneProps {
  parameters: HeadParameters
  revealed: ReadonlySet<AssemblyStep>
  /** Radians per second of automatic turn. 0 holds still. */
  spin?: number
  /** Lets the officer orbit, zoom and inspect the model directly. */
  interactive?: boolean
  landmarks?: boolean
  active?: boolean
}

function HeadRig({
  parameters,
  revealed,
  spin = 0.08,
  landmarks = true,
}: Omit<HeadSceneProps, 'active' | 'interactive'>) {
  const spinner = useRef<Group>(null)
  const sweepLight = useRef<PointLight>(null)

  /* ---- Generation ------------------------------------------------------
     One pass. The surface function is shared by the skull, the hair, the
     beard and every anchor, so features are guaranteed to sit on the head
     that was actually generated rather than on an assumed one. */
  const built = useMemo(() => {
    const surface = createHeadSurface(parameters)

    return {
      surface,
      head: createHeadGeometry(surface, 4),
      neck: createNeckGeometry(parameters),
      shoulders: createShouldersGeometry(parameters),
      ear: createEarGeometry(parameters),
      earAt: earAnchor(surface, parameters),
      nose: createNoseGeometry(parameters),
      nostril: createNostrilGeometry(parameters),
      nostrilAt: nostrilAnchor(parameters),
      lips: createLipsGeometry(parameters),
      sclera: createScleraGeometry(parameters),
      iris: createIrisGeometry(parameters),
      pupil: createPupilGeometry(parameters),
      upperLid: createEyelidGeometry('upper', parameters),
      lowerLid: createEyelidGeometry('lower', parameters),
      eyebrow: createEyebrowGeometry(parameters),
      hair: createHairGeometry(surface, parameters),
      beard: createBeardGeometry(surface, parameters),
      moustache: createMoustacheGeometry(parameters),
      lensRim: createLensRimGeometry(parameters),
      lens: createLensGeometry(parameters),
      bridge: createBridgeGeometry(),
      temple: createTempleGeometryMemo(),
      landmarkPoints: createLandmarkGeometry(surface),

      anchors: {
        eyeLeft: onSurface(surface, [0.35 + parameters.eyeSpacing * 0.07, 0.055, 0.87], -0.03),
        eyeRight: onSurface(surface, [-(0.35 + parameters.eyeSpacing * 0.07), 0.055, 0.87], -0.03),
        browLeft: onSurface(surface, [0.33 + parameters.eyeSpacing * 0.06, 0.2, 0.89], 0.012),
        browRight: onSurface(surface, [-(0.33 + parameters.eyeSpacing * 0.06), 0.2, 0.89], 0.012),
        nose: onSurface(surface, [0, -0.08, 1], -0.012),
        lips: onSurface(surface, [0, -0.41, 0.93], 0.004),
        moustache: onSurface(surface, [0, -0.3, 0.96], 0.01),
        lensLeft: onSurface(surface, [0.35, 0.05, 0.88], 0.055),
        lensRight: onSurface(surface, [-0.35, 0.05, 0.88], 0.055),
      },
    }
  }, [parameters])

  useEffect(
    () => () => {
      built.head.dispose()
      built.neck.dispose()
      built.shoulders.dispose()
      built.ear.dispose()
      built.nose.dispose()
      built.nostril.dispose()
      built.lips.dispose()
      built.sclera.dispose()
      built.iris.dispose()
      built.pupil.dispose()
      built.upperLid.dispose()
      built.lowerLid.dispose()
      built.eyebrow.dispose()
      built.hair?.dispose()
      built.beard?.dispose()
      built.moustache?.dispose()
      built.lensRim.dispose()
      built.lens.dispose()
      built.bridge.dispose()
      built.temple.dispose()
      built.landmarkPoints.dispose()
    },
    [built],
  )

  /* ---- Materials -------------------------------------------------------
     One set per assembly slot. The reveal animation writes opacity on the
     materials beneath a slot, so a material shared across slots would be
     dragged to zero along with whichever faded first. */
  const materials = useMemo(() => {
    const skin = (hex: string) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.86 - parameters.softness * 0.06,
        metalness: 0,
        flatShading: true,
      })

    const hair = () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(parameters.hairHex),
        roughness: 0.94,
        metalness: 0,
        flatShading: true,
      })

    const lipColour = new THREE.Color(parameters.skinHex)
    const hsl = { h: 0, s: 0, l: 0 }
    lipColour.getHSL(hsl)
    lipColour.setHSL(Math.max(0, hsl.h - 0.01), Math.min(1, hsl.s + 0.14), Math.max(0, hsl.l - 0.12))

    const lens = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cfe0ea'),
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    })
    lens.userData.baseOpacity = 0.16

    return {
      base: skin(parameters.skinHex),
      earSkin: skin(parameters.skinHex),
      lidSkin: skin(parameters.skinHex),
      noseSkin: skin(parameters.skinHex),
      lips: new THREE.MeshStandardMaterial({
        color: lipColour,
        roughness: 0.72,
        flatShading: true,
      }),
      brow: hair(),
      hairCap: hair(),
      beard: hair(),
      moustache: hair(),
      sclera: new THREE.MeshStandardMaterial({ color: new THREE.Color('#e9e6e2'), roughness: 0.42 }),
      iris: new THREE.MeshStandardMaterial({
        color: new THREE.Color(parameters.eyeHex),
        roughness: 0.3,
      }),
      pupil: new THREE.MeshStandardMaterial({ color: new THREE.Color('#0b0a0c'), roughness: 0.35 }),
      /* Nostrils. Not pure black: a cavity still catches a little bounce, and
         absolute black reads as a hole punched in the render rather than as
         an opening in a face. */
      nostril: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1a1013'),
        roughness: 0.95,
        metalness: 0,
      }),
      frame: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2a2f38'),
        roughness: 0.36,
        metalness: 0.55,
      }),
      lens,
      landmark: new THREE.PointsMaterial({
        size: 0.05,
        color: new THREE.Color('#e6c7a5'),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        sizeAttenuation: true,
        blending: THREE.AdditiveBlending,
      }),
    }
  }, [parameters])

  useEffect(
    () => () => Object.values(materials).forEach((material) => material.dispose()),
    [materials],
  )

  /* ---- Reveal ---------------------------------------------------------- */
  const slots = useRef(new Map<AssemblyStep, Group | null>())
  const progress = useRef(new Map<AssemblyStep, number>())

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const time = state.clock.elapsedTime

    for (const step of ASSEMBLY_STEPS) {
      const node = slots.current.get(step)
      if (!node) continue

      const target = revealed.has(step) ? 1 : 0
      let value = progress.current.get(step) ?? 0
      value = damp(value, target, 6.5, delta)
      if (Math.abs(value - target) < 0.004) value = target
      progress.current.set(step, value)

      node.visible = value > 0.002
      node.scale.setScalar(0.9 + 0.1 * value)
      node.position.y = -(RISE[step] ?? 0.03) * (1 - value)

      node.traverse((child) => {
        const mesh = child as Mesh
        if (!mesh.isMesh) return
        const material = mesh.material as THREE.MeshStandardMaterial
        const base = material.userData.baseOpacity ?? 1
        material.opacity = base * value
        material.transparent = value < 0.995 || base < 1
        material.depthWrite = value > 0.5
      })
    }

    if (spinner.current && spin !== 0) spinner.current.rotation.y += delta * spin

    /* Sweep: a soft light travelling past the model, not an overlay bar. */
    if (sweepLight.current) {
      const phase = (time % 11) / 11
      if (phase < 0.34) {
        const t = phase / 0.34
        sweepLight.current.visible = true
        sweepLight.current.position.y = 1.7 - t * 3.4
        sweepLight.current.intensity = Math.sin(t * Math.PI) * 5.5
      } else {
        sweepLight.current.visible = false
      }
    }
  })

  const slot = (step: AssemblyStep) => (node: Group | null) => {
    slots.current.set(step, node)
  }

  const earScale = 1
  const earTilt = 0.12 + parameters.earProtrusion * 0.1

  return (
    <group ref={spinner}>
      {/* Always present: the skull, neck and shoulders are the reconstruction,
          not an attachment to it. */}
      <mesh geometry={built.shoulders} material={materials.base} position={[0, -1.86, 0]} />
      <mesh geometry={built.neck} material={materials.base} position={[0, -1.2, 0]} />
      <mesh geometry={built.head} material={materials.base} />

      {landmarks && <points geometry={built.landmarkPoints} material={materials.landmark} />}

      {/* Ears */}
      <group ref={slot('ears')}>
        <mesh
          geometry={built.ear}
          material={materials.earSkin}
          position={built.earAt}
          rotation={[0, -earTilt, 0]}
          scale={earScale}
        />
        <mesh
          geometry={built.ear}
          material={materials.earSkin}
          position={[-built.earAt.x, built.earAt.y, built.earAt.z]}
          rotation={[0, Math.PI + earTilt, 0]}
          scale={earScale}
        />
      </group>

      {/* Eyes */}
      <group ref={slot('eyes')}>
        {([1, -1] as const).map((side) => {
          const position = side === 1 ? built.anchors.eyeLeft : built.anchors.eyeRight
          return (
            <group
              key={side}
              position={position}
              rotation={[0, side * 0.24, side * parameters.eyeTilt * 0.12]}
            >
              <mesh geometry={built.sclera} material={materials.sclera} />
              <mesh geometry={built.iris} material={materials.iris} position={[0, 0, 0.001]} />
              <mesh geometry={built.pupil} material={materials.pupil} position={[0, 0, 0.002]} />
              <mesh geometry={built.upperLid} material={materials.lidSkin} rotation={[-0.34, 0, 0]} />
              <mesh geometry={built.lowerLid} material={materials.lidSkin} rotation={[0.16, 0, 0]} />
            </group>
          )
        })}
      </group>

      {/* Eyebrows */}
      <group ref={slot('eyebrows')}>
        <mesh
          geometry={built.eyebrow}
          material={materials.brow}
          position={built.anchors.browLeft}
          rotation={[0.12, 0.3, parameters.eyeTilt * 0.1]}
        />
        <mesh
          geometry={built.eyebrow}
          material={materials.brow}
          position={built.anchors.browRight}
          rotation={[0.12, -0.3, Math.PI - parameters.eyeTilt * 0.1]}
        />
      </group>

      {/* Nose, with the nostrils seated into its underside */}
      <group ref={slot('nose')}>
        <group position={built.anchors.nose} rotation={[0.16, 0, 0]}>
          <mesh geometry={built.nose} material={materials.noseSkin} />

          {([1, -1] as const).map((side) => (
            <mesh
              key={side}
              geometry={built.nostril}
              material={materials.nostril}
              position={[
                side * built.nostrilAt[0],
                built.nostrilAt[1],
                built.nostrilAt[2],
              ]}
              /* Angled outward and down, following the alar rim. */
              rotation={[0.42, side * -0.28, side * 0.12]}
            />
          ))}
        </group>
      </group>

      {/* Lips */}
      <group ref={slot('lips')}>
        <mesh
          geometry={built.lips}
          material={materials.lips}
          position={built.anchors.lips}
          rotation={[0.2, 0, 0]}
        />
      </group>

      {/* Hair */}
      {built.hair && (
        <group ref={slot('hair')}>
          <mesh geometry={built.hair} material={materials.hairCap} />
        </group>
      )}

      {/* Beard */}
      {built.beard && (
        <group ref={slot('beard')}>
          <mesh geometry={built.beard} material={materials.beard} />
        </group>
      )}

      {/* Moustache */}
      {built.moustache && (
        <group ref={slot('moustache')}>
          <mesh
            geometry={built.moustache}
            material={materials.moustache}
            position={built.anchors.moustache}
            rotation={[0.24, 0, 0]}
          />
        </group>
      )}

      {/* Spectacles */}
      {parameters.glasses && (
        <group ref={slot('glasses')}>
          {([1, -1] as const).map((side) => {
            const position = side === 1 ? built.anchors.lensLeft : built.anchors.lensRight
            return (
              <group key={side} position={position} rotation={[0, side * 0.2, 0]}>
                <mesh geometry={built.lensRim} material={materials.frame} />
                <mesh geometry={built.lens} material={materials.lens} />
              </group>
            )
          })}

          <mesh
            geometry={built.bridge}
            material={materials.frame}
            position={[0, built.anchors.lensLeft.y, built.anchors.lensLeft.z - 0.02]}
            rotation={[0, 0, Math.PI / 2]}
          />

          {([1, -1] as const).map((side) => (
            <mesh
              key={side}
              geometry={built.temple}
              material={materials.frame}
              position={[side * 0.63, built.anchors.lensLeft.y + 0.01, 0.16]}
              rotation={[0, side * 0.42, 0.04]}
            />
          ))}
        </group>
      )}

      <pointLight
        ref={sweepLight}
        color="#e6c7a5"
        distance={4.2}
        decay={1.6}
        position={[0, 1.7, 2.1]}
        visible={false}
      />
    </group>
  )
}

/** Hoisted so the temple bar is not rebuilt on every generation. */
let templeGeometry: THREE.BufferGeometry | null = null
function createTempleGeometryMemo(): THREE.BufferGeometry {
  if (!templeGeometry) templeGeometry = new THREE.BoxGeometry(0.62, 0.014, 0.011)
  return templeGeometry
}

export default function HeadScene({
  active = true,
  interactive = true,
  ...rig
}: HeadSceneProps) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, -0.12, 3.9], fov: 32, near: 0.1, far: 30 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        /* Khronos PBR Neutral, not ACES.
           ACES filmic desaturates saturated colours hard on its way to film
           response, which meant red hair rendered as brown and the officer's
           chosen colour did not survive to the screen. Neutral is designed to
           preserve material colour, which is the whole requirement here. */
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1.0
      }}
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
    >
      {/* Three-point studio lighting: warm key from the front left, cool fill
          from the right so the shadow side picks up the interface's navy, and
          a brass rim behind to separate the silhouette from the background. */}
      <ambientLight intensity={0.42} color="#8ea3c4" />
      <directionalLight position={[-2.6, 2.4, 3.2]} intensity={2.5} color="#fff2e4" />
      <directionalLight position={[3.4, 0.4, 1.6]} intensity={0.75} color="#7f9dc9" />
      <directionalLight position={[0.8, 1.4, -3]} intensity={1.5} color="#c08457" />
      <pointLight position={[0, -2.4, 1.8]} intensity={1.6} distance={7} color="#4a6285" />

      <HeadRig {...rig} />

      {interactive && (
        <OrbitControls
          enablePan={false}
          minDistance={2.4}
          maxDistance={6}
          /* Unrestricted vertically, so the model can be checked from above
             and below as well as in profile. */
          minPolarAngle={0}
          maxPolarAngle={Math.PI}
          target={[0, -0.15, 0]}
          enableDamping
          dampingFactor={0.08}
        />
      )}
    </Canvas>
  )
}
