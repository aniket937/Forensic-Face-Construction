import { cn } from '@/lib/cn'

/**
 * Shared chrome for every form control - inputs, textareas and anything added
 * later. Kept in its own module so a control's appearance can never drift
 * between components, and so importing it does not drag a React component
 * along with it.
 */
export function controlSurface(invalid: boolean): string {
  return cn(
    'w-full rounded-2xl bg-abyss/45 text-parchment',
    'border border-brass-300/12 outline-none',
    'transition-[border-color,background-color,box-shadow] duration-[var(--duration-normal)] ease-standard',
    'hover:border-brass-300/22',
    'focus:border-brass-500/55 focus:bg-abyss/65',
    'focus:shadow-[0_0_0_4px_rgb(192_132_87_/_0.10)]',
    invalid &&
      'border-alert/55 hover:border-alert/70 focus:border-alert focus:shadow-[0_0_0_4px_rgb(239_68_68_/_0.12)]',
    'disabled:cursor-not-allowed disabled:opacity-45',
  )
}
