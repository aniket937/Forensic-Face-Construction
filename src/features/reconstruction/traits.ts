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
  | 'forehead'
  | 'hair'
  | 'hairColour'
  | 'hairLength'
  | 'hairStyle'
  | 'eyebrows'
  | 'eyes'
  | 'eyeColour'
  | 'nose'
  | 'noseBridge'
  | 'nostrils'
  | 'cheeks'
  | 'cheekbones'
  | 'jawline'
  | 'chin'
  | 'lips'
  | 'mouth'
  | 'teeth'
  | 'skinTone'
  | 'skinTexture'
  | 'facialHair'
  | 'moustache'
  | 'beard'
  | 'ears'
  | 'earSize'
  | 'earShape'
  | 'neck'
  | 'scars'
  | 'moles'
  | 'birthmarks'
  | 'wrinkles'
  | 'freckles'
  | 'glasses'
  | 'accessories'
  | 'age'
  | 'gender'
  | 'ethnicity'
  | 'expression'
  | 'headShape'
  | 'overallNotes'

export type TraitValues = Record<TraitId, string>

export type TraitKind = 'text' | 'select' | 'number' | 'textarea'

export interface TraitDefinition {
  id: TraitId
  label: string
  kind: TraitKind
  placeholder: string
  /** Section the field appears under in the form. */
  group: TraitGroupId
  /** Closed vocabulary. Present for `select` fields only. */
  options?: readonly string[]
  /** Shown beneath the control when the field needs explaining. */
  hint?: string
  /** Spans the full width of the section grid. */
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
  | 'ears'
  | 'skin'
  | 'marks'
  | 'notes'

export interface TraitGroup {
  id: TraitGroupId
  label: string
  detail: string
}

export const TRAIT_GROUPS: TraitGroup[] = [
  { id: 'identity', label: 'Identity', detail: 'Broad characteristics that set the underlying proportions.' },
  { id: 'structure', label: 'Head and face structure', detail: 'The bone beneath everything else.' },
  { id: 'eyes', label: 'Eyes and brow', detail: 'The feature witnesses recall first and most reliably.' },
  { id: 'nose', label: 'Nose', detail: 'Dorsum, tip and nostrils.' },
  { id: 'mouth', label: 'Mouth and jaw', detail: 'Lips, mouth width and dentition.' },
  { id: 'hair', label: 'Hair', detail: 'Scalp hair only. Facial hair is recorded separately.' },
  { id: 'facialHair', label: 'Facial hair', detail: 'Leave blank if the subject was clean shaven.' },
  { id: 'ears', label: 'Ears', detail: 'Frequently unobserved. Leave blank rather than guessing.' },
  { id: 'skin', label: 'Skin', detail: 'Complexion and surface character.' },
  { id: 'marks', label: 'Distinguishing marks', detail: 'The details that turn a likeness into an identification.' },
  { id: 'notes', label: 'Officer notes', detail: 'Anything the structured fields cannot carry.' },
]

/* -------------------------------------------------------------------------
   Vocabularies

   Closed lists where the value must drive geometry predictably, open text
   where a witness's own words matter more than a taxonomy.
   ---------------------------------------------------------------------- */

const FACE_SHAPES = ['Oval', 'Round', 'Square', 'Rectangular', 'Heart', 'Diamond', 'Triangular', 'Long'] as const
const GENDERS = ['Male', 'Female', 'Not stated'] as const
const SKIN_TONES = ['Very fair', 'Fair', 'Wheatish', 'Olive', 'Medium brown', 'Dark brown', 'Very dark'] as const
const EXPRESSIONS = ['Neutral', 'Serious', 'Slight smile', 'Smiling', 'Frowning', 'Angry', 'Surprised', 'Tense'] as const
const EAR_SIZES = ['Small', 'Medium', 'Large'] as const
const EAR_SHAPES = ['Rounded', 'Pointed', 'Square', 'Protruding', 'Flat against head', 'Attached lobe', 'Free lobe'] as const
const HAIR_LENGTHS = ['Bald', 'Shaved', 'Very short', 'Short', 'Medium', 'Long', 'Very long'] as const
const HAIR_COLOURS = ['Black', 'Dark brown', 'Brown', 'Light brown', 'Blonde', 'Red', 'Grey', 'White', 'Salt and pepper'] as const
const EYE_COLOURS = ['Black', 'Dark brown', 'Brown', 'Hazel', 'Green', 'Blue', 'Grey'] as const

/* -------------------------------------------------------------------------
   The attribute set
   ---------------------------------------------------------------------- */

export const TRAITS: TraitDefinition[] = [
  /* ---- Identity ---- */
  { id: 'age', label: 'Age', kind: 'number', placeholder: '28', group: 'identity', hint: 'Approximate is fine. Drives soft-tissue and bone maturity.' },
  { id: 'gender', label: 'Gender', kind: 'select', options: GENDERS, placeholder: 'Not stated', group: 'identity' },
  { id: 'ethnicity', label: 'Ethnicity', kind: 'text', placeholder: 'Indian', group: 'identity', hint: 'As described by the witness. Influences average proportions only.' },
  { id: 'expression', label: 'Expression', kind: 'select', options: EXPRESSIONS, placeholder: 'Neutral', group: 'identity' },

  /* ---- Structure ---- */
  { id: 'faceShape', label: 'Face shape', kind: 'select', options: FACE_SHAPES, placeholder: 'Oval', group: 'structure' },
  { id: 'headShape', label: 'Head shape', kind: 'text', placeholder: 'Slightly elongated', group: 'structure' },
  { id: 'forehead', label: 'Forehead', kind: 'text', placeholder: 'Broad', group: 'structure' },
  { id: 'cheeks', label: 'Cheeks', kind: 'text', placeholder: 'Slightly full', group: 'structure' },
  { id: 'cheekbones', label: 'Cheekbones', kind: 'text', placeholder: 'High', group: 'structure' },
  { id: 'jawline', label: 'Jawline', kind: 'text', placeholder: 'Sharp', group: 'structure' },
  { id: 'chin', label: 'Chin', kind: 'text', placeholder: 'Rounded', group: 'structure' },
  { id: 'neck', label: 'Neck', kind: 'text', placeholder: 'Average', group: 'structure' },

  /* ---- Eyes ---- */
  { id: 'eyes', label: 'Eyes', kind: 'text', placeholder: 'Almond-shaped', group: 'eyes' },
  { id: 'eyeColour', label: 'Eye colour', kind: 'select', options: EYE_COLOURS, placeholder: 'Dark brown', group: 'eyes' },
  { id: 'eyebrows', label: 'Eyebrows', kind: 'text', placeholder: 'Thick and straight', group: 'eyes' },

  /* ---- Nose ---- */
  { id: 'nose', label: 'Nose', kind: 'text', placeholder: 'Medium length with rounded tip', group: 'nose', wide: true },
  { id: 'noseBridge', label: 'Nose bridge', kind: 'text', placeholder: 'Straight', group: 'nose' },
  { id: 'nostrils', label: 'Nostrils', kind: 'text', placeholder: 'Medium', group: 'nose' },

  /* ---- Mouth ---- */
  { id: 'lips', label: 'Lips', kind: 'text', placeholder: 'Medium thickness', group: 'mouth' },
  { id: 'mouth', label: 'Mouth', kind: 'text', placeholder: 'Average width', group: 'mouth' },
  { id: 'teeth', label: 'Teeth', kind: 'text', placeholder: 'Normal', group: 'mouth' },

  /* ---- Hair ---- */
  { id: 'hairLength', label: 'Hair length', kind: 'select', options: HAIR_LENGTHS, placeholder: 'Short', group: 'hair' },
  { id: 'hairColour', label: 'Hair colour', kind: 'select', options: HAIR_COLOURS, placeholder: 'Black', group: 'hair' },
  { id: 'hair', label: 'Hair', kind: 'text', placeholder: 'Thick', group: 'hair', hint: 'Density and texture.' },
  { id: 'hairStyle', label: 'Hair style', kind: 'text', placeholder: 'Side part', group: 'hair' },

  /* ---- Facial hair ---- */
  { id: 'facialHair', label: 'Facial hair', kind: 'text', placeholder: 'Light stubble', group: 'facialHair' },
  { id: 'moustache', label: 'Moustache', kind: 'text', placeholder: 'Thin', group: 'facialHair' },
  { id: 'beard', label: 'Beard', kind: 'text', placeholder: 'Short boxed beard', group: 'facialHair' },

  /* ---- Ears ---- */
  { id: 'ears', label: 'Ears', kind: 'text', placeholder: 'Visible', group: 'ears' },
  { id: 'earSize', label: 'Ear size', kind: 'select', options: EAR_SIZES, placeholder: 'Medium', group: 'ears' },
  { id: 'earShape', label: 'Ear shape', kind: 'select', options: EAR_SHAPES, placeholder: 'Rounded', group: 'ears' },

  /* ---- Skin ---- */
  { id: 'skinTone', label: 'Skin tone', kind: 'select', options: SKIN_TONES, placeholder: 'Wheatish', group: 'skin' },
  { id: 'skinTexture', label: 'Skin texture', kind: 'text', placeholder: 'Smooth', group: 'skin' },
  { id: 'wrinkles', label: 'Wrinkles', kind: 'text', placeholder: 'None', group: 'skin' },

  /* ---- Marks ---- */
  { id: 'scars', label: 'Scars', kind: 'text', placeholder: 'None', group: 'marks' },
  { id: 'moles', label: 'Moles', kind: 'text', placeholder: 'Small mole below left eye', group: 'marks' },
  { id: 'birthmarks', label: 'Birthmarks', kind: 'text', placeholder: 'None', group: 'marks' },
  { id: 'freckles', label: 'Freckles', kind: 'text', placeholder: 'None', group: 'marks' },
  { id: 'glasses', label: 'Glasses', kind: 'text', placeholder: 'None', group: 'marks' },
  { id: 'accessories', label: 'Accessories', kind: 'text', placeholder: 'None', group: 'marks' },

  /* ---- Notes ---- */
  { id: 'overallNotes', label: 'Overall notes', kind: 'textarea', placeholder: 'Looks athletic and healthy.', group: 'notes', wide: true },
]

export const TRAIT_BY_ID: Record<TraitId, TraitDefinition> = TRAITS.reduce(
  (map, trait) => {
    map[trait.id] = trait
    return map
  },
  {} as Record<TraitId, TraitDefinition>,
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
