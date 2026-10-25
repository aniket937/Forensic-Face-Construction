/* ============================================================================
   Structured facial description.

   Forty labelled attributes, replacing free-text entry entirely. Each is
   optional; a description that omits a field falls back to an anthropometric
   average rather than producing an incomplete head.

   This module is the single source of truth for the form, the prompt builder,
   the parameter mapper and the tests. Adding an attribute means adding a row
   here and a mapping in `headParameters.ts`, nothing else.
   ========================================================================= */

export type TraitId =
  | 'faceShape'
  | 'hair'
  | 'hairLength'
  | 'hairStyle'
  | 'eyes'
  | 'eyebrows'
  | 'nose'
  | 'lips'
  | 'jawline'
  | 'chin'
  | 'age'
  | 'gender'
  | 'facialHair'

export type TraitValues = Record<TraitId, string>

export type TraitKind = 'text' | 'select' | 'number' | 'textarea'

export interface TraitDefinition {
  id: TraitId
  label: string
  kind: TraitKind
  placeholder: string
  group: TraitGroupId
  options?: readonly string[]
  hint?: string
  wide?: boolean
}

export type TraitGroupId =
  | 'identity'
  | 'structure'
  | 'eyes'
  | 'nose'
  | 'mouth'
  | 'hair'
  | 'facialHair'

export interface TraitGroup {
  id: TraitGroupId
  label: string
  detail: string
}

export const TRAIT_GROUPS: TraitGroup[] = [
  { id: 'identity', label: 'Identity', detail: 'Basic characteristics.' },
  { id: 'structure', label: 'Head and face structure', detail: 'Face shape and structure.' },
  { id: 'eyes', label: 'Eyes and brow', detail: 'Eye features.' },
  { id: 'nose', label: 'Nose', detail: 'Nose shape.' },
  { id: 'mouth', label: 'Mouth and jaw', detail: 'Lips and jaw.' },
  { id: 'hair', label: 'Hair', detail: 'Hair details.' },
  { id: 'facialHair', label: 'Facial hair', detail: 'Facial hair details.' },
]

const FACE_SHAPES = ['Oval', 'Round', 'Square', 'Rectangular', 'Heart', 'Diamond', 'Triangular', 'Long'] as const
const GENDERS = ['Male', 'Female', 'Not stated'] as const
const HAIR_LENGTHS = ['Bald', 'Shaved', 'Very short', 'Short', 'Medium', 'Long', 'Very long'] as const

export const TRAITS: TraitDefinition[] = [
  /* ---- Identity ---- */
  { id: 'age', label: 'Age', kind: 'number', placeholder: '28', group: 'identity' },
  { id: 'gender', label: 'Gender', kind: 'select', options: GENDERS, placeholder: 'Not stated', group: 'identity' },

  /* ---- Structure ---- */
  { id: 'faceShape', label: 'Face shape', kind: 'select', options: FACE_SHAPES, placeholder: 'Oval', group: 'structure' },
  { id: 'jawline', label: 'Jawline', kind: 'text', placeholder: 'Sharp', group: 'structure' },
  { id: 'chin', label: 'Chin', kind: 'text', placeholder: 'Rounded', group: 'structure' },

  /* ---- Eyes ---- */
  { id: 'eyes', label: 'Eyes', kind: 'text', placeholder: 'Almond-shaped', group: 'eyes' },
  { id: 'eyebrows', label: 'Eyebrows', kind: 'text', placeholder: 'Thick and straight', group: 'eyes' },

  /* ---- Nose ---- */
  { id: 'nose', label: 'Nose', kind: 'text', placeholder: 'Medium length', group: 'nose', wide: true },

  /* ---- Mouth ---- */
  { id: 'lips', label: 'Lips', kind: 'text', placeholder: 'Medium thickness', group: 'mouth' },

  /* ---- Hair ---- */
  { id: 'hairLength', label: 'Hair length', kind: 'select', options: HAIR_LENGTHS, placeholder: 'Short', group: 'hair' },
  { id: 'hair', label: 'Hair', kind: 'text', placeholder: 'Thick', group: 'hair' },
  { id: 'hairStyle', label: 'Hair style', kind: 'text', placeholder: 'Side part', group: 'hair' },

  /* ---- Facial hair ---- */
  { id: 'facialHair', label: 'Facial hair', kind: 'text', placeholder: 'None', group: 'facialHair' },
]

export const TRAIT_BY_ID: Record<TraitId, TraitDefinition> = TRAITS.reduce(
  (map, trait) => {
    map[trait.id] = trait
    return map
  },
  {} as Record<TraitId, TraitDefinition>,
)

)

export const EMPTY_TRAITS: TraitValues = TRAITS.reduce((values, trait) => {
  values[trait.id] = ''
  return values
}, {} as TraitValues)

export function traitsForGroup(group: TraitGroupId): TraitDefinition[] {
  return TRAITS.filter((trait) => trait.group === group)
}

/** How many attributes the officer has actually supplied. */
export function filledCount(values: TraitValues): number {
  return TRAITS.reduce((count, trait) => (values[trait.id]?.trim() ? count + 1 : count), 0)
}

/* -------------------------------------------------------------------------
   Validation

   Every field is optional, so this checks form rather than presence: a value
   that is present must be usable. An officer should never be blocked for
   leaving a gap, only for entering something the generator cannot read.
   ---------------------------------------------------------------------- */

export type TraitErrors = Partial<Record<TraitId, string>>

export function validateTraits(values: Partial<TraitValues>): TraitErrors {
  const errors: TraitErrors = {}

  const age = values.age?.trim()
  if (age) {
    const parsed = Number(age.replace(/[^\d]/g, ''))
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 110) {
      errors.age = 'Enter an age between 1 and 110, or leave it blank.'
    }
  }

  /* Closed vocabularies are entered through a listbox, so an out-of-range
     value means the state was set from somewhere else. Worth catching. */
  for (const trait of TRAITS) {
    if (trait.kind !== 'select' || !trait.options) continue
    const value = values[trait.id]?.trim()
    if (!value) continue
    if (!trait.options.some((option) => option.toLowerCase() === value.toLowerCase())) {
      errors[trait.id] = `Choose one of the listed options for ${trait.label.toLowerCase()}.`
    }
  }

  return errors
}

export function hasTraitErrors(values: Partial<TraitValues>): boolean {
  return Object.keys(validateTraits(values)).length > 0
}

export const TRAIT_COUNT = TRAITS.length

/**
 * The worked example from the brief, used by the form's "load example" action
 * and by the tests as a known-complete description.
 */
export const EXAMPLE_TRAITS: TraitValues = {
  faceShape: 'Oval',
  forehead: 'Broad',
  hair: 'Thick',
  hairColour: 'Black',
  hairLength: 'Short',
  hairStyle: 'Side part',
  eyebrows: 'Thick and straight',
  eyes: 'Almond-shaped',
  eyeColour: 'Dark brown',
  nose: 'Medium length with rounded tip',
  noseBridge: 'Straight',
  nostrils: 'Medium',
  cheeks: 'Slightly full',
  cheekbones: 'High',
  jawline: 'Sharp',
  chin: 'Rounded',
  lips: 'Medium thickness',
  mouth: 'Average width',
  teeth: 'Normal',
  skinTone: 'Wheatish',
  skinTexture: 'Smooth',
  facialHair: 'Light stubble',
  moustache: 'Thin',
  beard: 'Short boxed beard',
  ears: 'Visible',
  earSize: 'Medium',
  earShape: 'Rounded',
  neck: 'Average',
  scars: 'None',
  moles: 'Small mole below left eye',
  birthmarks: 'None',
  wrinkles: 'None',
  freckles: 'None',
  glasses: 'None',
  accessories: 'None',
  age: '28',
  gender: 'Male',
  ethnicity: 'Indian',
  expression: 'Neutral',
  headShape: 'Slightly elongated',
  overallNotes: 'Looks athletic and healthy.',
}
