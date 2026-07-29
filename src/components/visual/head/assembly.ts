import type { HeadParameters } from './headParameters'

/* ============================================================================
   Assembly sequence.

   The order the generated head is revealed in. Structure first, then the
   features that sit on it, then everything worn over the top.

   Skull, neck and shoulders are not in the list: they are the reconstruction
   itself and are present from the first frame. Only attachments are staged.
   ========================================================================= */

export const ASSEMBLY_STEPS = [
  'ears',
  'eyes',
  'eyebrows',
  'nose',
  'lips',
  'hair',
  'beard',
  'moustache',
  'glasses',
] as const

export type AssemblyStep = (typeof ASSEMBLY_STEPS)[number]

export const STEP_LABEL: Record<AssemblyStep, string> = {
  ears: 'Ears',
  eyes: 'Eyes',
  eyebrows: 'Eyebrows',
  nose: 'Nose',
  lips: 'Lips',
  hair: 'Hair',
  beard: 'Beard',
  moustache: 'Moustache',
  glasses: 'Spectacles',
}

/**
 * Whether a step produces anything for this description.
 *
 * A clean-shaven subject should not spend a beat of the animation applying a
 * beard: the sequence has to reflect the description, or it reads as theatre.
 */
export function stepApplies(step: AssemblyStep, p: HeadParameters): boolean {
  switch (step) {
    case 'hair':
      return p.hairLength > 0.02
    case 'beard':
      return p.beardDensity > 0.02
    case 'moustache':
      return p.moustache > 0.02
    case 'glasses':
      return p.glasses
    default:
      return true
  }
}

export function applicableSteps(p: HeadParameters): AssemblyStep[] {
  return ASSEMBLY_STEPS.filter((step) => stepApplies(step, p))
}
