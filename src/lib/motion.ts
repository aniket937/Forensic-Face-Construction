import type { Transition, Variants } from 'framer-motion'

/* ============================================================================
   The motion vocabulary.

   Four curves, three durations, one spring. Every animated surface in the
   product composes from this file so that the whole thing moves as one
   object rather than as a collection of independently-tuned widgets.
   ========================================================================= */

/** Standard easing for state changes the user initiated (hover, press). */
export const easeStandard = [0.4, 0, 0.2, 1] as const

/** Decelerating curve for things arriving on screen. Slow settle, no bounce. */
export const easeEntrance = [0.16, 1, 0.3, 1] as const

/** Accelerating curve for things leaving. Never used for entrances. */
export const easeExit = [0.4, 0, 1, 1] as const

/** The one spring. Used for anything the pointer drives directly. */
export const springSoft: Transition = {
  type: 'spring',
  stiffness: 220,
  damping: 28,
  mass: 0.9,
}

/** A slower, heavier spring for large surfaces (panels, the 3D rig). */
export const springHeavy: Transition = {
  type: 'spring',
  stiffness: 90,
  damping: 24,
  mass: 1.1,
}

export const durations = {
  fast: 0.18,
  normal: 0.32,
  slow: 0.56,
  page: 0.6,
} as const

/* ---------------------------------------------------------------------------
   Reveal - the house entrance animation. Fade up, short travel, long ease.
   `distance` is the only knob; callers should not invent their own variants.
   ------------------------------------------------------------------------ */
export function reveal(distance = 24, delay = 0): Variants {
  return {
    hidden: { opacity: 0, y: distance },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: durations.slow, ease: easeEntrance, delay },
    },
  }
}

/**
 * Stagger container. Children must use `revealChild` (or any variant with
 * `hidden` / `visible` keys) for the cascade to propagate.
 */
export function staggerContainer(stagger = 0.08, delayChildren = 0): Variants {
  return {
    hidden: {},
    visible: {
      transition: { staggerChildren: stagger, delayChildren },
    },
  }
}

export const revealChild: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: durations.slow, ease: easeEntrance },
  },
}

/* ---------------------------------------------------------------------------
   Page transition - fade with a small upward drift, 600ms, per spec.
   ------------------------------------------------------------------------ */
export const pageTransition: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: durations.page, ease: easeEntrance },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.32, ease: easeExit },
  },
}

/**
 * Default `whileInView` viewport config. A single shared object keeps every
 * section triggering at the same point in the scroll, which is what makes a
 * long page feel authored rather than assembled.
 */
export const viewportOnce = { once: true, amount: 0.25 } as const

/** Looser trigger for tall elements that would otherwise never cross 25%. */
export const viewportTall = { once: true, amount: 0.12 } as const
