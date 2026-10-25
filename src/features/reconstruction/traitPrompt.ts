import { TRAITS, EMPTY_TRAITS } from './traits'
import type { TraitId, TraitValues } from './traits'

/* ============================================================================
   Prompt construction.

   The raw form is never handed to the generator. Every field is read
   individually, gaps are filled with defaults that take account of what the
   witness *did* say, and the result is a complete descriptor plus a structured
   prompt string.

   The prompt string is not used by the current geometry pipeline, which reads
   the resolved descriptor directly. It exists because it is what a FastAPI
   generation service would receive, and building it now means the seam is
   real rather than hypothetical.
   ========================================================================= */

/** A description with every attribute resolved. No field is ever blank. */
export type ResolvedTraits = Record<TraitId, string>

export interface ResolvedDescription {
  /** Exactly what the officer supplied, untouched. */
  stated: TraitValues
  /** Every attribute, with defaults filled in. */
  resolved: ResolvedTraits
  /** Attributes the officer actually supplied. */
  statedFields: TraitId[]
  /** Attributes filled from defaults. */
  inferredFields: TraitId[]
  /** Stable 32-bit identity, derived from the resolved description. */
  seed: number
  /** Structured prompt for a generation service. */
  prompt: string
}

/* -------------------------------------------------------------------------
   Defaults

   Context aware rather than fixed. An unstated jawline on a 60-year-old male
   is not the same jawline as on a 20-year-old female, and defaulting both to
   "average" would erase exactly the information the officer did give.
   ---------------------------------------------------------------------- */

interface DefaultContext {
  age: number
  masculine: number // 0 feminine, 0.5 unstated, 1 masculine
}

function readAge(values: TraitValues): number {
  const match = values.age.match(/\d{1,3}/)
  const parsed = match ? Number(match[0]) : Number.NaN
  // A plausible adult default when nothing was said.
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 110) return 32
  return parsed
}

function readMasculine(values: TraitValues): number {
  const gender = values.gender?.trim()?.toLowerCase() || ''
  if (/^m|male|man|boy/.test(gender) && !/female|woman/.test(gender)) return 1
  if (/female|woman|girl/.test(gender)) return 0
  return 0.5
}

const DEFAULTS: Record<TraitId, (context: DefaultContext) => string> = {
  faceShape: () => 'Oval',
  headShape: () => 'Average proportions',
  forehead: ({ masculine }) => (masculine > 0.6 ? 'Average height, slightly sloped' : 'Average height, upright'),
  cheeks: ({ age }) => (age > 55 ? 'Slightly hollow' : 'Average fullness'),
  cheekbones: () => 'Average prominence',
  jawline: ({ masculine }) => (masculine > 0.6 ? 'Moderately defined' : 'Softly defined'),
  chin: () => 'Average, rounded',
  neck: ({ masculine }) => (masculine > 0.6 ? 'Average thickness' : 'Slender'),

  eyes: () => 'Average size, almond-shaped',
  eyeColour: () => 'Dark brown',
  eyebrows: ({ masculine }) => (masculine > 0.6 ? 'Medium thickness, straight' : 'Medium thickness, gently arched'),

  nose: () => 'Medium length, average width',
  noseBridge: () => 'Straight',
  nostrils: () => 'Medium',

  lips: () => 'Medium thickness',
  mouth: () => 'Average width',
  teeth: () => 'Not observed',

  hair: () => 'Average density',
  hairColour: ({ age }) => (age > 60 ? 'Grey' : age > 45 ? 'Salt and pepper' : 'Black'),
  hairLength: ({ masculine }) => (masculine > 0.6 ? 'Short' : 'Medium'),
  hairStyle: () => 'Plain, no distinctive parting',

  facialHair: ({ masculine, age }) =>
    masculine > 0.6 && age > 18 ? 'Light stubble' : 'Clean shaven',
  moustache: () => 'None',
  beard: () => 'None',

  ears: () => 'Not observed',
  earSize: () => 'Medium',
  earShape: () => 'Rounded',

  skinTone: () => 'Medium brown',
  skinTexture: ({ age }) => (age > 50 ? 'Weathered' : 'Smooth'),
  wrinkles: ({ age }) =>
    age > 60 ? 'Pronounced around eyes and mouth' : age > 40 ? 'Fine lines around eyes' : 'None',

  scars: () => 'None reported',
  moles: () => 'None reported',
  birthmarks: () => 'None reported',
  freckles: () => 'None reported',
  glasses: () => 'None',
  accessories: () => 'None',

  age: ({ age }) => String(age),
  gender: ({ masculine }) => (masculine > 0.6 ? 'Male' : masculine < 0.4 ? 'Female' : 'Not stated'),
  ethnicity: () => 'Not stated',
  expression: () => 'Neutral',
  overallNotes: () => 'No further observations recorded.',
}

/* -------------------------------------------------------------------------
   Hashing

   FNV-1a over the resolved description. Deterministic, well distributed, and
   sensitive to a single character: two descriptions that differ anywhere
   produce unrelated seeds, which is what stops near-identical inputs
   collapsing onto the same identity.
   ---------------------------------------------------------------------- */

export function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Normalised so trivial differences in spacing or case do not change identity. */
function canonical(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/* -------------------------------------------------------------------------
   Resolution
   ---------------------------------------------------------------------- */

export function resolveDescription(values: Partial<TraitValues>): ResolvedDescription {
  const stated: TraitValues = { ...EMPTY_TRAITS, ...values }

  const context: DefaultContext = {
    age: readAge(stated),
    masculine: readMasculine(stated),
  }

  const resolved = {} as ResolvedTraits
  const statedFields: TraitId[] = []
  const inferredFields: TraitId[] = []

  for (const trait of TRAITS) {
    const supplied = stated[trait.id]?.trim() ?? ''
    if (supplied) {
      resolved[trait.id] = supplied
      statedFields.push(trait.id)
    } else {
      resolved[trait.id] = DEFAULTS[trait.id](context)
      inferredFields.push(trait.id)
    }
  }

  /* The seed is taken from the resolved description, so an unstated field
     contributes its default. Two officers who leave the same gaps therefore
     reach the same face, which is the behaviour a shared case file needs. */
  const signature = TRAITS.map((trait) => `${trait.id}=${canonical(resolved[trait.id])}`).join('|')

  return {
    stated,
    resolved,
    statedFields,
    inferredFields,
    seed: hashString(signature),
    prompt: buildPrompt(resolved, statedFields),
  }
}

/**
 * The structured prompt a generation service would receive.
 *
 * Marks inferred values explicitly, so a downstream model can weight what the
 * witness actually said above what the system assumed. A prompt that presents
 * defaults as testimony would be misrepresenting the account.
 */
function buildPrompt(resolved: ResolvedTraits, statedFields: TraitId[]): string {
  const stated = new Set(statedFields)

  const lines = TRAITS.map((trait) => {
    const marker = stated.has(trait.id) ? '' : '  [inferred]'
    return `${trait.label}: ${resolved[trait.id]}${marker}`
  })

  return [
    'Forensic facial reconstruction request.',
    'Produce a complete human head: skull, forehead, both ears, jaw, chin and neck.',
    'Anatomically proportioned, bilaterally symmetric apart from stated asymmetries.',
    '',
    ...lines,
  ].join('\n')
}
