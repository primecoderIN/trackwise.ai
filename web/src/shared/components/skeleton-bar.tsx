// Crisp, flat rectangular loading placeholder bar shared across every workspace screen.
// Avoids pill-shaped skeletons and solid block placeholders so inline loading states match real layout geometry
// and minimize layout shifts when data arrives.

import { cn } from "@primecoderin/fast-ui-react"

export interface SkeletonBarProps {
  className?: string
}

/** Flat rectangular pulse bar (`rounded-[2px]`) for inline text, figures, icons, and controls. */
export function SkeletonBar({ className }: SkeletonBarProps) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-[2px] bg-muted", className)} />
}
