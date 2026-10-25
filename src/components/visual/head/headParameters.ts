import { hashString } from '@/features/reconstruction/traitPrompt'
import type { ResolvedDescription, ResolvedTraits } from '@/features/reconstruction/traitPrompt'

/* ============================================================================
   Description to anthropometry.

   Turns the resolved description into the measurement set the generator
   sculpts from. Every parameter is centred on 0, where 0 is the population
   average and +/-1 is the practical extreme, so the generator can treat them
   uniformly and a missing attribute simply contributes nothing.

   Two influences combine:

     traits    the dominant signal. Stating a sharp jawline moves the jaw
               parameters and nothing else, so an officer changing one field
               sees that feature change.
     identity  a per-description hash, applied at low amplitude across every
               parameter. This is what makes two descriptions that differ in a
               few fields read as two different people rather than as the same
               person with an edit.
   ========================================================================= */

export interface HeadParameters {
  /* Cranium */
  skullWidth: number
  skullHeight: number
  skullDepth: number
  headElongation: number
  occiput: number
  templeWidth: number
  foreheadHeight: number
  foreheadSlope: number
  foreheadWidth: number

  /* Mid-face */
  cheekbone: number
  cheekboneHeight: number
  cheekFullness: number
  midfaceLength: number

  /* Mandible */
  jawWidth: number
  jawAngle: number
  jawLength: number
  chinWidth: number
  chinProjection: number
  chinHeight: number

  /* Orbits */
  eyeSpacing: number
  eyeSize: number
  eyeDepth: number
  eyeTilt: number
  browRidge: number
  browThickness: number
  browArch: number

  /* Nose */
  noseLength: number
  noseWidth: number
  noseTip: number
  bridgeHeight: number
  bridgeConvexity: number
  nostrilFlare: number

  /* Mouth */
  lipUpper: number
  lipLower: number
  mouthWidth: number
  mouthCorner: number

  /* Ears */
  earSize: number
  earProtrusion: number
  earPoint: number
  earLobe: number

  /* Neck */
  neckWidth: number
  neckLength: number

  /* Global modifiers */
  age: number
  masculinity: number
  softness: number
  asymmetry: number

  /* Appearance */
  skinHex: string
  hairHex: string
  eyeHex: string
  hairLength: number
  hairVolume: number
  hairParting: number
  beardDensity: number
  beardLength: number
  moustache: number
  glasses: boolean
}

/* -------------------------------------------------------------------------
   Matching helpers
   ---------------------------------------------------------------------- */

const has = (text: string, pattern: RegExp) => pattern.test(text)

/**
 * Scores a phrase along one axis.
 *
 * Each entry is a pattern and the value it implies. The first match wins, so
 * specific phrases are listed before general ones. Returns 0 when nothing
 * matches, which is the population average.
 */
function score(text: string, table: [RegExp, number][]): number {
  for (const [pattern, value] of table) {
    if (pattern.test(text)) return value
  }
  return 0
}

const clamp = (value: number, min = -1, max = 1) =>
  value < min ? min : value > max ? max : value

/* -------------------------------------------------------------------------
   Palettes
   ---------------------------------------------------------------------- */

const SKIN_TABLE: [RegExp, string][] = [
  [/very dark|deep|ebony/, '#4a3125'],
  [/dark brown|dark/, '#6b4630'],
  [/medium brown|brown|dusky/, '#8d6244'],
  [/olive/, '#a8804f'],
  [/wheatish|tan|medium/, '#c39463'],
  [/very fair|pale|very light/, '#f0d3bb'],
  [/fair|light/, '#e2b998'],
]

/**
 * Hair colours, chosen to stay distinguishable once lit.
 *
 * These are lighter and more saturated than a hair swatch would be on paper.
 * The model is lit from three sides and rendered small, so a true-to-life
 * auburn resolves to an indistinct dark brown on screen; the officer picked
 * "red" and has to be able to see red. Ordered so compound phrases such as
 * "dark brown" and "salt and pepper" are matched before their parts.
 */
const HAIR_TABLE: [RegExp, string][] = [
  [/salt and pepper|greying|graying/, '#7d7772'],
  [/white/, '#e4e1dc'],
  [/gr[ea]y|silver/, '#a3a2a1'],
  [/blonde|blond/, '#d9ac5e'],
  [/red|ginger/, '#b8431c'],
  [/auburn/, '#8f3b1f'],
  [/light brown/, '#8a6039'],
  [/dark brown/, '#43301f'],
  [/brown/, '#5f422a'],
  [/black|dark/, '#211d20'],
  // "Fair" describes hair only when nothing else did; it means blonde here.
  [/fair/, '#d9ac5e'],
]

const EYE_TABLE: [RegExp, string][] = [
  [/hazel/, '#7a6033'],
  [/green/, '#4a6b46'],
  [/blue/, '#3f6b8c'],
  [/gr[ea]y/, '#6b7681'],
  [/light brown|amber/, '#7d5326'],
  [/dark brown|dark/, '#3d2718'],
  [/brown/, '#5b3a21'],
  [/black/, '#221a16'],
]

function pick(text: string, table: [RegExp, string][], fallback: string): string {
  for (const [pattern, value] of table) {
    if (pattern.test(text)) return value
  }
  return fallback
}

/* -------------------------------------------------------------------------
   Identity jitter

   A small deterministic offset per parameter, drawn from the description's
   seed. Amplitude is kept low enough that a stated attribute always dominates
   its own parameter, and high enough that no two descriptions share a face.
   ---------------------------------------------------------------------- */

function jitterFor(seed: number, key: string, amplitude: number): number {
  const value = hashString(`${seed}:${key}`) / 0xffffffff
  return (value * 2 - 1) * amplitude
}

/* -------------------------------------------------------------------------
   Mapping
   ---------------------------------------------------------------------- */

export function deriveParameters(description: ResolvedDescription): HeadParameters {
  const t: ResolvedTraits = description.resolved
  const seed = description.seed

  const lower = (id: keyof ResolvedTraits) => (t[id] || '').toLowerCase()

  const faceShape = lower('faceShape')
  const headShape = lower('headShape')
  const forehead = lower('forehead')
  const cheeks = lower('cheeks')
  const cheekbones = lower('cheekbones')
  const jawline = lower('jawline')
  const chin = lower('chin')
  const eyes = lower('eyes')
  const eyebrows = lower('eyebrows')
  const nose = lower('nose')
  const bridge = lower('noseBridge')
  const nostrils = lower('nostrils')
  const lips = lower('lips')
  const mouth = lower('mouth')
  const ears = lower('ears')
  const earSize = lower('earSize')
  const earShape = lower('earShape')
  const neck = lower('neck')
  const expression = lower('expression')
  const ethnicity = lower('ethnicity')
  const hairLengthText = lower('hairLength')
  const hairText = lower('hair')
  const hairStyle = lower('hairStyle')
  const facialHair = lower('facialHair')
  const beard = lower('beard')
  const moustache = lower('moustache')
  const glasses = lower('glasses')
  const accessories = lower('accessories')

  const ageYears = Number(t.age.match(/\d{1,3}/)?.[0] ?? 32)
  // -1 at childhood, 0 in the thirties, +1 in old age.
  const age = clamp((ageYears - 32) / 40)

  const genderText = lower('gender')
  const masculinity = /female|woman|girl/.test(genderText)
    ? -1
    : /male|man|boy/.test(genderText)
      ? 1
      : 0

  /* ---- Face shape drives several parameters at once, the way bone does ---- */
  const shape = {
    round: has(faceShape, /round/),
    square: has(faceShape, /square/),
    rectangular: has(faceShape, /rectangul|oblong/),
    heart: has(faceShape, /heart/),
    diamond: has(faceShape, /diamond/),
    triangular: has(faceShape, /triangul/),
    long: has(faceShape, /long/),
  }

  const elongation =
    score(headShape, [
      [/elongat|long|dolicho/, 0.55],
      [/broad|wide|brachy|flat/, -0.5],
    ]) +
    (shape.long || shape.rectangular ? 0.5 : 0) +
    (shape.round ? -0.45 : 0)

  const parameters: HeadParameters = {
    /* ---- Cranium ---- */
    skullWidth: clamp(
      score(headShape, [[/broad|wide/, 0.45], [/narrow/, -0.4]]) +
        (shape.round ? 0.5 : 0) +
        (shape.square ? 0.35 : 0) +
        (shape.long ? -0.35 : 0) +
        masculinity * 0.12 +
        jitterFor(seed, 'skullWidth', 0.22),
    ),
    skullHeight: clamp(elongation * 0.5 + jitterFor(seed, 'skullHeight', 0.2)),
    skullDepth: clamp(
      score(headShape, [[/deep/, 0.4], [/flat|shallow/, -0.4]]) +
        jitterFor(seed, 'skullDepth', 0.22),
    ),
    headElongation: clamp(elongation + jitterFor(seed, 'headElongation', 0.18)),
    occiput: clamp(
      score(headShape, [[/flat back|flattened/, -0.6], [/pronounced back|prominent occip/, 0.6]]) +
        jitterFor(seed, 'occiput', 0.28),
    ),
    templeWidth: clamp(
      (shape.diamond ? -0.4 : 0) + (shape.heart ? 0.25 : 0) + jitterFor(seed, 'templeWidth', 0.24),
    ),
    foreheadHeight: clamp(
      score(forehead, [
        [/very high|tall|receding hairline/, 0.65],
        [/high/, 0.45],
        [/low|short/, -0.45],
      ]) +
        age * 0.15 +
        jitterFor(seed, 'foreheadHeight', 0.22),
    ),
    foreheadSlope: clamp(
      score(forehead, [
        [/slop|slant|receding/, 0.55],
        [/upright|vertical|straight|prominent/, -0.5],
      ]) +
        masculinity * 0.2 +
        jitterFor(seed, 'foreheadSlope', 0.2),
    ),
    foreheadWidth: clamp(
      score(forehead, [[/broad|wide/, 0.5], [/narrow/, -0.5]]) +
        (shape.heart ? 0.3 : 0) +
        jitterFor(seed, 'foreheadWidth', 0.22),
    ),

    /* ---- Mid-face ---- */
    cheekbone: clamp(
      score(cheekbones, [
        [/very high|very prominent|sharp/, 0.75],
        [/high|prominent|pronounced|defined/, 0.55],
        [/low|flat|soft|subtle/, -0.45],
      ]) +
        (shape.diamond ? 0.4 : 0) +
        (has(ethnicity, /asian|mongol|central asian|tibet/) ? 0.25 : 0) +
        jitterFor(seed, 'cheekbone', 0.24),
    ),
    cheekboneHeight: clamp(
      score(cheekbones, [[/high/, 0.5], [/low/, -0.5]]) + jitterFor(seed, 'cheekboneHeight', 0.22),
    ),
    cheekFullness: clamp(
      score(cheeks, [
        [/very full|chubby|round|plump/, 0.7],
        [/slightly full|full/, 0.4],
        [/hollow|sunken|gaunt|thin|drawn/, -0.65],
      ]) -
        age * 0.25 +
        masculinity * -0.1 +
        jitterFor(seed, 'cheekFullness', 0.24),
    ),
    midfaceLength: clamp(elongation * 0.4 + age * 0.1 + jitterFor(seed, 'midfaceLength', 0.2)),

    /* ---- Mandible ---- */
    jawWidth: clamp(
      score(jawline, [
        [/very wide|very broad|heavy/, 0.75],
        [/wide|broad|square|strong/, 0.55],
        [/narrow|slim|tapered|slender/, -0.55],
      ]) +
        (shape.square || shape.rectangular ? 0.45 : 0) +
        (shape.heart || shape.triangular ? -0.35 : 0) +
        masculinity * 0.3 +
        jitterFor(seed, 'jawWidth', 0.22),
    ),
    jawAngle: clamp(
      score(jawline, [
        [/sharp|angular|chisel|defined|square/, 0.65],
        [/soft|round|weak|undefined/, -0.55],
      ]) +
        masculinity * 0.25 -
        age * 0.2 +
        jitterFor(seed, 'jawAngle', 0.22),
    ),
    jawLength: clamp(elongation * 0.35 + jitterFor(seed, 'jawLength', 0.22)),
    chinWidth: clamp(
      score(chin, [
        [/wide|broad|square/, 0.6],
        [/narrow|pointed|point|tapered/, -0.6],
      ]) +
        masculinity * 0.2 +
        jitterFor(seed, 'chinWidth', 0.24),
    ),
    chinProjection: clamp(
      score(chin, [
        [/prominent|jutting|strong|protruding/, 0.65],
        [/receding|weak|slight/, -0.65],
      ]) +
        masculinity * 0.2 +
        jitterFor(seed, 'chinProjection', 0.24),
    ),
    chinHeight: clamp(
      score(chin, [[/long|deep/, 0.5], [/short/, -0.5]]) + jitterFor(seed, 'chinHeight', 0.22),
    ),

    /* ---- Orbits ---- */
    eyeSpacing: clamp(
      score(eyes, [
        [/wide[- ]?set|far apart|wide apart/, 0.7],
        [/close[- ]?set|narrow[- ]?set|close together/, -0.7],
      ]) + jitterFor(seed, 'eyeSpacing', 0.26),
    ),
    eyeSize: clamp(
      score(eyes, [
        [/very large|big|wide open/, 0.65],
        [/large/, 0.45],
        [/small|narrow|squint/, -0.5],
      ]) -
        age * 0.15 +
        jitterFor(seed, 'eyeSize', 0.24),
    ),
    eyeDepth: clamp(
      score(eyes, [
        [/deep[- ]?set|sunken|hooded/, 0.65],
        [/protrud|bulg|prominent/, -0.55],
      ]) +
        age * 0.2 +
        masculinity * 0.15 +
        jitterFor(seed, 'eyeDepth', 0.24),
    ),
    eyeTilt: clamp(
      score(eyes, [
        [/upturn|upward|slanted up|almond/, 0.4],
        [/downturn|downward|droop/, -0.5],
      ]) + jitterFor(seed, 'eyeTilt', 0.24),
    ),
    browRidge: clamp(
      score(forehead, [[/prominent brow|heavy brow|pronounced brow/, 0.7]]) +
        masculinity * 0.45 +
        jitterFor(seed, 'browRidge', 0.2),
    ),
    browThickness: clamp(
      score(eyebrows, [
        [/very thick|bushy|heavy/, 0.75],
        [/thick|full|dense/, 0.5],
        [/thin|sparse|fine|plucked/, -0.6],
      ]) +
        masculinity * 0.2 +
        jitterFor(seed, 'browThickness', 0.22),
    ),
    browArch: clamp(
      score(eyebrows, [
        [/high arch|strongly arched|curved/, 0.7],
        [/arched/, 0.45],
        [/straight|flat|level/, -0.5],
      ]) -
        masculinity * 0.25 +
        jitterFor(seed, 'browArch', 0.22),
    ),

    /* ---- Nose ---- */
    noseLength: clamp(
      score(nose, [
        [/very long|long/, 0.6],
        [/short|small|stub/, -0.55],
        [/medium|average/, 0],
      ]) +
        age * 0.15 +
        jitterFor(seed, 'noseLength', 0.24),
    ),
    noseWidth: clamp(
      score(nose, [
        [/very wide|very broad|flat/, 0.7],
        [/wide|broad|thick/, 0.5],
        [/narrow|thin|slim/, -0.55],
      ]) +
        (has(ethnicity, /african|afro|caribbean/) ? 0.3 : 0) +
        (has(ethnicity, /european|caucas|nordic/) ? -0.2 : 0) +
        jitterFor(seed, 'noseWidth', 0.24),
    ),
    noseTip: clamp(
      score(nose, [
        [/upturn|snub|turned up/, 0.6],
        [/round|bulbous|blunt/, 0.3],
        [/pointed|sharp|refined/, -0.4],
        [/droop|hook|downward/, -0.7],
      ]) + jitterFor(seed, 'noseTip', 0.24),
    ),
    bridgeHeight: clamp(
      score(bridge, [
        [/very high|prominent|raised/, 0.7],
        [/high|straight/, 0.3],
        [/low|flat|shallow/, -0.6],
      ]) + jitterFor(seed, 'bridgeHeight', 0.24),
    ),
    bridgeConvexity: clamp(
      score(bridge, [
        [/roman|aquiline|hook|convex|hump|bump/, 0.7],
        [/concave|scoop|dish|snub/, -0.6],
        [/straight/, 0],
      ]) + jitterFor(seed, 'bridgeConvexity', 0.22),
    ),
    nostrilFlare: clamp(
      score(nostrils, [
        [/very wide|flared|large|broad/, 0.65],
        [/wide/, 0.4],
        [/narrow|small|pinched/, -0.55],
      ]) + jitterFor(seed, 'nostrilFlare', 0.24),
    ),

    /* ---- Mouth ---- */
    lipUpper: clamp(
      score(lips, [
        [/very full|very thick|plump/, 0.7],
        [/full|thick/, 0.45],
        [/thin|narrow/, -0.6],
      ]) -
        age * 0.2 -
        masculinity * 0.15 +
        jitterFor(seed, 'lipUpper', 0.22),
    ),
    lipLower: clamp(
      score(lips, [
        [/very full|very thick|plump/, 0.75],
        [/full|thick/, 0.5],
        [/thin|narrow/, -0.55],
      ]) -
        age * 0.15 +
        jitterFor(seed, 'lipLower', 0.22),
    ),
    mouthWidth: clamp(
      score(mouth, [
        [/very wide|very broad/, 0.7],
        [/wide|broad|large/, 0.45],
        [/narrow|small|thin/, -0.5],
      ]) + jitterFor(seed, 'mouthWidth', 0.24),
    ),
    mouthCorner: clamp(
      score(expression, [
        [/smil|happy|grin/, 0.65],
        [/frown|angry|scowl|tense|serious/, -0.5],
        [/surpris/, 0.15],
      ]) + jitterFor(seed, 'mouthCorner', 0.14),
    ),

    /* ---- Ears ---- */
    earSize: clamp(
      score(earSize, [
        [/very large|large|big/, 0.6],
        [/small/, -0.55],
      ]) +
        score(ears, [[/large|prominent/, 0.3], [/small/, -0.3]]) +
        age * 0.25 +
        jitterFor(seed, 'earSize', 0.22),
    ),
    earProtrusion: clamp(
      score(earShape, [
        [/protrud|stick|jug|prominent/, 0.75],
        [/flat against|close|flat/, -0.7],
      ]) +
        score(ears, [[/protrud|stick out/, 0.4], [/flat|close/, -0.4]]) +
        jitterFor(seed, 'earProtrusion', 0.24),
    ),
    earPoint: clamp(
      score(earShape, [
        [/point/, 0.7],
        [/square/, -0.3],
        [/round/, -0.5],
      ]) + jitterFor(seed, 'earPoint', 0.2),
    ),
    earLobe: clamp(
      score(earShape, [
        [/free lobe|detached|hanging/, 0.65],
        [/attached lobe|attached/, -0.65],
      ]) + jitterFor(seed, 'earLobe', 0.24),
    ),

    /* ---- Neck ---- */
    neckWidth: clamp(
      score(neck, [
        [/thick|broad|muscular|wide|stocky/, 0.65],
        [/thin|slender|slim|narrow|long/, -0.55],
      ]) +
        masculinity * 0.25 +
        jitterFor(seed, 'neckWidth', 0.22),
    ),
    neckLength: clamp(
      score(neck, [
        [/long|elongated/, 0.6],
        [/short|stocky/, -0.6],
      ]) + jitterFor(seed, 'neckLength', 0.22),
    ),

    /* ---- Global ---- */
    age,
    masculinity,
    softness: clamp(0.4 - masculinity * 0.3 + Math.max(0, -age) * 0.3),
    /* Real faces are never symmetric. A small deterministic bias keeps the
       result from looking manufactured, and stated asymmetries add to it. */
    asymmetry: clamp(
      0.35 +
        (has((t.scars || '').toLowerCase(), /^(?!none)/) ? 0.2 : 0) +
        Math.abs(jitterFor(seed, 'asymmetry', 0.5)),
      0,
      1,
    ),

    /* ---- Appearance ---- */
    skinHex: pick(lower('skinTone'), SKIN_TABLE, '#8d6244'),
    hairHex: pick(lower('hairColour'), HAIR_TABLE, '#1a1719'),
    eyeHex: pick(lower('eyeColour'), EYE_TABLE, '#5b3a21'),

    hairLength: has(hairLengthText, /bald|shaved|none/)
      ? 0
      : has(hairLengthText, /very long/)
        ? 1
        : has(hairLengthText, /long/)
          ? 0.78
          : has(hairLengthText, /medium|mid/)
            ? 0.5
            : has(hairLengthText, /very short|crew|buzz/)
              ? 0.16
              : has(hairLengthText, /short/)
                ? 0.3
                : 0.35,
    hairVolume: clamp(
      0.5 +
        score(hairText, [
          [/very thick|dense|bushy|voluminous|curly|afro/, 0.4],
          [/thick|full|wavy/, 0.22],
          [/thin|sparse|fine|balding|receding/, -0.35],
        ]) -
        Math.max(0, age) * 0.15,
      0.05,
      1,
    ),
    hairParting: has(hairStyle, /left/)
      ? -1
      : has(hairStyle, /right/)
        ? 1
        : has(hairStyle, /side part|parted/)
          ? (hashString(`${seed}:part`) % 2 === 0 ? -1 : 1)
          : has(hairStyle, /centre part|center part|middle part/)
            ? 0
            : jitterFor(seed, 'part', 0.4),

    beardDensity: has(beard, /^(none|no beard|clean)/)
      ? has(facialHair, /stubble|light/)
        ? 0.28
        : has(facialHair, /^(none|clean|no)/)
          ? 0
          : 0
      : has(beard, /full|thick|heavy|bushy|long/)
        ? 1
        : has(beard, /short|boxed|trimmed|goatee/)
          ? 0.62
          : has(facialHair, /stubble/)
            ? 0.28
            : has(facialHair, /^(none|clean|no)/)
              ? 0
              : 0.45,
    beardLength: has(beard, /long|full|bushy/)
      ? 0.9
      : has(beard, /short|boxed|trimmed/)
        ? 0.42
        : has(facialHair, /stubble/)
          ? 0.12
          : 0.3,
    moustache: has(moustache, /^(none|no)/)
      ? 0
      : has(moustache, /thick|heavy|handlebar|full/)
        ? 1
        : has(moustache, /thin|pencil|light/)
          ? 0.5
          : moustache.trim()
            ? 0.7
            : 0,

    glasses:
      !has(glasses, /^(none|no|nil|not)/) && glasses.trim().length > 0
        ? true
        : has(accessories, /glass|spectacle|specs|eyewear/),
  }

  return parameters
}
