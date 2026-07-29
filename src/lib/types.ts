/* ============================================================================
   Shared type utilities.
   ========================================================================= */

/**
 * DOM event props whose names Framer Motion reuses for its own callbacks with
 * incompatible signatures (`onAnimationStart` receives an animation definition,
 * not an `AnimationEvent`; the drag handlers receive pan info, not a
 * `DragEvent`).
 *
 * Any component that accepts native element props and forwards them to a
 * `motion.*` element must strip these, or the two definitions collide.
 */
type MotionReservedProps =
  | 'onAnimationStart'
  | 'onAnimationEnd'
  | 'onAnimationIteration'
  | 'onDrag'
  | 'onDragStart'
  | 'onDragEnd'
  | 'onDragEnter'
  | 'onDragExit'
  | 'onDragLeave'
  | 'onDragOver'
  | 'onDrop'

/** Native element props, safe to spread onto a `motion.*` element. */
export type MotionSafe<T> = Omit<T, MotionReservedProps>
