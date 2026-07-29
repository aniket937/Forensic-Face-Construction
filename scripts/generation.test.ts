import {
  EMPTY_TRAITS,
  EXAMPLE_TRAITS,
  TRAITS,
  TRAIT_BY_ID,
  validateTraits,
} from '../src/features/reconstruction/traits'
import type { TraitValues } from '../src/features/reconstruction/traits'
import { createHeadGeometry, createHeadSurface } from '../src/components/visual/head/generateHead'
import { createNoseGeometry, nostrilAnchor } from '../src/components/visual/head/generateFeatures'
import { resolveDescription } from '../src/features/reconstruction/traitPrompt'
import { deriveParameters } from '../src/components/visual/head/headParameters'
import type { HeadParameters } from '../src/components/visual/head/headParameters'
import { applicableSteps } from '../src/components/visual/head/assembly'
import { subjectLine, summariseDescription } from '../src/features/reconstruction/summary'

/* ============================================================================
   Generation checks.

   The two properties that matter most and are easiest to break silently:

     determinism  the same description must always reproduce the same face
     diversity    two different descriptions must produce two different people

   A generator can pass a visual review and fail both of these, so they are
   asserted numerically rather than looked at.
   ========================================================================= */

let failures = 0
let checks = 0

function check(label: string, actual: unknown, expected: unknown) {
  checks += 1
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) {
    failures += 1
    console.error(`  FAIL  ${label}\n        expected ${e}\n        actual   ${a}`)
  }
}

function assert(label: string, condition: boolean, detail = '') {
  check(label + (detail ? ` (${detail})` : ''), condition, true)
}

function group(name: string, run: () => void) {
  console.log(`\n${name}`)
  run()
}

const traits = (overrides: Partial<TraitValues> = {}): TraitValues => ({
  ...EMPTY_TRAITS,
  ...overrides,
})

const paramsFor = (values: TraitValues): HeadParameters =>
  deriveParameters(resolveDescription(values))

/** Numeric parameters only, for distance comparisons. */
function numericKeys(p: HeadParameters): (keyof HeadParameters)[] {
  return (Object.keys(p) as (keyof HeadParameters)[]).filter(
    (key) => typeof p[key] === 'number',
  )
}

/** Mean absolute difference across every numeric parameter. */
function distance(a: HeadParameters, b: HeadParameters): number {
  const keys = numericKeys(a)
  const total = keys.reduce(
    (sum, key) => sum + Math.abs((a[key] as number) - (b[key] as number)),
    0,
  )
  return total / keys.length
}

/* -------------------------------------------------------------------------- */

group('resolution fills every attribute', () => {
  const empty = resolveDescription(EMPTY_TRAITS)
  check('nothing stated', empty.statedFields.length, 0)
  check('everything inferred', empty.inferredFields.length, TRAITS.length)
  assert(
    'no attribute is left blank',
    TRAITS.every((trait) => empty.resolved[trait.id].trim().length > 0),
  )

  const full = resolveDescription(EXAMPLE_TRAITS)
  check('example states every attribute', full.statedFields.length, TRAITS.length)
  check('nothing inferred', full.inferredFields.length, 0)
})

group('defaults take account of what was said', () => {
  const young = resolveDescription(traits({ age: '20' }))
  const old = resolveDescription(traits({ age: '70' }))
  assert('age changes the wrinkle default', young.resolved.wrinkles !== old.resolved.wrinkles)
  assert('age changes the hair colour default', young.resolved.hairColour !== old.resolved.hairColour)

  const male = resolveDescription(traits({ gender: 'Male' }))
  const female = resolveDescription(traits({ gender: 'Female' }))
  assert('gender changes the jawline default', male.resolved.jawline !== female.resolved.jawline)
  assert('gender changes the hair length default', male.resolved.hairLength !== female.resolved.hairLength)
})

group('the prompt is structured, not raw', () => {
  const { prompt } = resolveDescription(traits({ faceShape: 'Round' }))
  assert('names the task', prompt.includes('Forensic facial reconstruction request'))
  assert('demands a complete head', prompt.includes('both ears'))
  assert('carries the stated value', prompt.includes('Face shape: Round'))
  assert('marks inferred values', prompt.includes('[inferred]'))
  assert(
    'stated values are not marked inferred',
    !/Face shape: Round\s+\[inferred\]/.test(prompt),
  )

  const every = resolveDescription(EXAMPLE_TRAITS)
  assert(
    'every attribute appears in the prompt',
    TRAITS.every((trait) => every.prompt.includes(`${trait.label}:`)),
  )
  assert('a full description marks nothing inferred', !every.prompt.includes('[inferred]'))
})

group('determinism', () => {
  const a = resolveDescription(EXAMPLE_TRAITS)
  const b = resolveDescription(EXAMPLE_TRAITS)
  check('same description, same seed', a.seed, b.seed)
  check('same description, same parameters', paramsFor(EXAMPLE_TRAITS), paramsFor(EXAMPLE_TRAITS))

  // Whitespace and casing are not identity.
  const spaced = resolveDescription(traits({ ...EXAMPLE_TRAITS, faceShape: '  Oval  ' }))
  check('surrounding whitespace is ignored', spaced.seed, a.seed)

  // Leaving a field blank must reach the same face as stating its default.
  const blank = resolveDescription(traits({ gender: 'Male', age: '32' }))
  const explicit = resolveDescription(
    traits({ gender: 'Male', age: '32', expression: 'Neutral' }),
  )
  check('an unstated field resolves to its default identity', blank.seed, explicit.seed)
})

group('diversity: every attribute changes the face', () => {
  const base = traits({ gender: 'Male', age: '30' })
  const baseParams = paramsFor(base)

  // Each of these must move the model measurably.
  const variations: [string, Partial<TraitValues>][] = [
    ['nose', { nose: 'Long and narrow with a pointed tip' }],
    ['eyes', { eyes: 'Small deep-set close together' }],
    ['hair', { hairLength: 'Long', hairColour: 'Blonde' }],
    ['jawline', { jawline: 'Very wide and square' }],
    ['age', { age: '68' }],
    ['ethnicity', { ethnicity: 'West African' }],
    ['gender', { gender: 'Female' }],
    ['skin tone', { skinTone: 'Very fair' }],
    ['expression', { expression: 'Smiling' }],
    ['ear shape', { earShape: 'Protruding', earSize: 'Large' }],
    ['cheekbones', { cheekbones: 'Very high and prominent' }],
    ['chin', { chin: 'Prominent and pointed' }],
    ['lips', { lips: 'Very full' }],
    ['forehead', { forehead: 'Very high and sloped' }],
    ['nose bridge', { noseBridge: 'Aquiline with a pronounced hump' }],
    ['neck', { neck: 'Thick and muscular' }],
  ]

  for (const [label, change] of variations) {
    const changed = paramsFor(traits({ ...base, ...change }))
    const moved = distance(baseParams, changed)
    assert(`${label} changes the model`, moved > 0.02, `distance ${moved.toFixed(3)}`)
  }
})

group('diversity: descriptions produce distinct individuals', () => {
  const people: TraitValues[] = [
    traits({ gender: 'Male', age: '25', faceShape: 'Square', nose: 'Broad', hairLength: 'Short' }),
    traits({ gender: 'Female', age: '40', faceShape: 'Heart', nose: 'Narrow', hairLength: 'Long' }),
    traits({ gender: 'Male', age: '65', faceShape: 'Long', nose: 'Aquiline', hairLength: 'Bald' }),
    traits({ gender: 'Female', age: '19', faceShape: 'Round', nose: 'Small', hairLength: 'Medium' }),
    traits(EXAMPLE_TRAITS),
  ]

  const derived = people.map(paramsFor)
  const seeds = people.map((p) => resolveDescription(p).seed)

  check('every identity is unique', new Set(seeds).size, seeds.length)

  let closest = Number.POSITIVE_INFINITY
  for (let i = 0; i < derived.length; i += 1) {
    for (let j = i + 1; j < derived.length; j += 1) {
      closest = Math.min(closest, distance(derived[i], derived[j]))
    }
  }
  assert(
    'no two descriptions collapse onto the same face',
    closest > 0.05,
    `closest pair ${closest.toFixed(3)}`,
  )
})

group('diversity: a single word still yields a different person', () => {
  // The identity hash covers the whole description, so even a minimal edit
  // produces a distinct individual rather than the same face nudged.
  const a = traits({ ...EXAMPLE_TRAITS })
  const b = traits({ ...EXAMPLE_TRAITS, moles: 'Small mole below right eye' })

  check('seeds differ', resolveDescription(a).seed === resolveDescription(b).seed, false)
  assert(
    'the model differs',
    distance(paramsFor(a), paramsFor(b)) > 0.01,
    distance(paramsFor(a), paramsFor(b)).toFixed(3),
  )
})

group('parameters stay in range', () => {
  const samples = [EMPTY_TRAITS, EXAMPLE_TRAITS, traits({ age: '95', gender: 'Female' })]

  for (const sample of samples) {
    const p = paramsFor(sample)
    const bad = numericKeys(p).filter((key) => {
      const value = p[key] as number
      if (key === 'hairLength' || key === 'hairVolume' || key === 'beardDensity') {
        return value < 0 || value > 1
      }
      return !Number.isFinite(value) || value < -1.2 || value > 1.2
    })
    check('no parameter escapes its range', bad, [])
  }
})

group('assembly reflects the description', () => {
  const bald = paramsFor(traits({ hairLength: 'Bald', facialHair: 'Clean shaven', glasses: 'None' }))
  const steps = applicableSteps(bald)
  assert('no hair step for a bald subject', !steps.includes('hair'))
  assert('no beard step when clean shaven', !steps.includes('beard'))
  assert('no glasses step when none worn', !steps.includes('glasses'))
  assert('the head itself always has ears, eyes and a nose', ['ears', 'eyes', 'nose'].every((s) => steps.includes(s as never)))

  const full = paramsFor(EXAMPLE_TRAITS)
  const fullSteps = applicableSteps(full)
  assert('a full description applies hair', fullSteps.includes('hair'))
  assert('a full description applies a beard', fullSteps.includes('beard'))
})

group('appearance mapping', () => {
  check('very fair skin', paramsFor(traits({ skinTone: 'Very fair' })).skinHex, '#f0d3bb')
  check('very dark skin', paramsFor(traits({ skinTone: 'Very dark' })).skinHex, '#4a3125')
  check('blue eyes', paramsFor(traits({ eyeColour: 'Blue' })).eyeHex, '#3f6b8c')
  check('glasses from the accessories field', paramsFor(traits({ accessories: 'Wire spectacles' })).glasses, true)
  check('no glasses when the field says none', paramsFor(traits({ glasses: 'None' })).glasses, false)
})

group('the chosen hair colour reaches the model', () => {
  const channels = (hex: string) => ({
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  })

  const hairFor = (choice: string) => paramsFor(traits({ hairColour: choice })).hairHex

  // The complaint that prompted these: picking red produced brown.
  const red = channels(hairFor('Red'))
  assert('red is red-dominant', red.r > red.g + 60 && red.r > red.b + 80, JSON.stringify(red))
  assert('red is not near-black', red.r > 120, `r=${red.r}`)

  const blonde = channels(hairFor('Blonde'))
  assert('blonde is light', blonde.r > 180 && blonde.g > 140, JSON.stringify(blonde))

  const white = channels(hairFor('White'))
  assert('white is near-white', white.r > 210 && white.g > 210 && white.b > 210)

  const black = channels(hairFor('Black'))
  assert('black is dark', black.r < 60 && black.g < 60)

  // Compound phrases must beat their parts.
  check('dark brown is distinct from brown', hairFor('Dark brown') === hairFor('Brown'), false)
  check(
    'salt and pepper is not read as pepper',
    hairFor('Salt and pepper') === hairFor('Black'),
    false,
  )

  // Every option in the vocabulary must be visually distinguishable.
  const options = TRAIT_BY_ID.hairColour.options ?? []
  assert('the vocabulary is non-empty', options.length > 0)
  const mapped = options.map((option) => hairFor(option))
  check('every hair colour is distinct', new Set(mapped).size, options.length)
})

group('nose geometry', () => {
  const p = paramsFor(traits({ nose: 'Medium length', gender: 'Male' }))

  const nose = createNoseGeometry(p)
  nose.computeBoundingBox()
  const box = nose.boundingBox!
  const size = { x: box.max.x - box.min.x, y: box.max.y - box.min.y, z: box.max.z - box.min.z }

  const head = createHeadGeometry(createHeadSurface(p), 3)
  head.computeBoundingBox()
  const headBox = head.boundingBox!
  const headSize = {
    x: headBox.max.x - headBox.min.x,
    y: headBox.max.y - headBox.min.y,
  }

  /* Proportion, not absolute size. A nose is roughly a sixth of face height
     and a fifth of face width; the previous shape was close to double both,
     which is what made it read as a growth rather than a feature. */
  const heightRatio = size.y / headSize.y
  const widthRatio = size.x / headSize.x

  assert('nose height is proportionate', heightRatio > 0.08 && heightRatio < 0.2, heightRatio.toFixed(3))
  assert('nose width is proportionate', widthRatio > 0.07 && widthRatio < 0.2, widthRatio.toFixed(3))
  assert('the nose projects forward', size.z > 0.03 && size.z < 0.16, size.z.toFixed(3))

  // A lofted tube, not a sphere: it must be taller than it is deep.
  assert('taller than deep', size.y > size.z, `${size.y.toFixed(3)} vs ${size.z.toFixed(3)}`)

  /* Closed mesh: every edge shared by exactly two triangles. An open shell
     would show back faces from below and break the "renders from any angle"
     requirement. */
  const index = nose.getIndex()!
  const edges = new Map<string, number>()
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    for (let e = 0; e < 3; e += 1) {
      const a = tri[e]
      const b = tri[(e + 1) % 3]
      const key = a < b ? `${a}_${b}` : `${b}_${a}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  const boundary = [...edges.values()].filter((count) => count !== 2).length
  check('the nose is a closed mesh', boundary, 0)

  nose.dispose()
  head.dispose()
})

group('nostrils', () => {
  const p = paramsFor(traits({ nose: 'Medium', nostrils: 'Medium' }))

  const nose = createNoseGeometry(p)
  nose.computeBoundingBox()
  const box = nose.boundingBox!

  const [x, y, z] = nostrilAnchor(p)

  assert('offset from the midline', x > 0.01, x.toFixed(3))
  assert('inside the alar width', x < box.max.x, `${x.toFixed(3)} vs ${box.max.x.toFixed(3)}`)
  assert('below the tip', y < 0, y.toFixed(3))
  assert('within the nose base', y > box.min.y, `${y.toFixed(3)} vs ${box.min.y.toFixed(3)}`)
  assert('set back from the tip', z < box.max.z, `${z.toFixed(3)} vs ${box.max.z.toFixed(3)}`)

  // Two openings, mirrored, never coincident.
  assert('the pair is separated', x * 2 > 0.02)

  const wide = nostrilAnchor(paramsFor(traits({ nose: 'Very wide', nostrils: 'Flared' })))
  const narrow = nostrilAnchor(paramsFor(traits({ nose: 'Narrow', nostrils: 'Pinched' })))
  assert('flared nostrils sit wider apart', wide[0] > narrow[0], `${wide[0].toFixed(3)} vs ${narrow[0].toFixed(3)}`)

  nose.dispose()
})

group('validation', () => {
  check('a blank form is valid', validateTraits(EMPTY_TRAITS), {})
  check('the example is valid', validateTraits(EXAMPLE_TRAITS), {})
  assert('a nonsense age is rejected', Boolean(validateTraits(traits({ age: '300' })).age))
  assert('a negative age is rejected', Boolean(validateTraits(traits({ age: '0' })).age))
  check('a sensible age is accepted', validateTraits(traits({ age: '44' })).age, undefined)
  assert(
    'a value outside a closed vocabulary is rejected',
    Boolean(validateTraits(traits({ gender: 'Martian' })).gender),
  )
})

group('summary reports testimony, not defaults', () => {
  const sparse = resolveDescription(traits({ gender: 'Male', nose: 'Broad' }))
  const lines = summariseDescription(sparse)
  check('only stated attributes are summarised', lines.length, 2)
  assert('the stated nose appears', lines.some((l) => l.startsWith('Nose:')))
  assert('an inferred jawline does not', !lines.some((l) => l.startsWith('Jawline:')))

  check('subject line uses stated gender', subjectLine(sparse), 'Unidentified male, age not stated')
  check(
    'subject line stays neutral when nothing was stated',
    subjectLine(resolveDescription(EMPTY_TRAITS)),
    'Unidentified subject, age not stated',
  )
})

/* -------------------------------------------------------------------------- */

console.log(`\n${checks - failures}/${checks} checks passed`)

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`)
  process.exit(1)
}
