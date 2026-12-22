// Build-time PNG favicon and PWA icon set generated via Next.js App Router (`app/icon.tsx`).
// Produces standard (32, 192, 512) and Android maskable (192, 512) icons at `/icon/<id>` referenced by `manifest.ts`.

import { renderBrandIcon } from "./_seo/brand-icon"

interface IconVariant {
  id: string
  size: number
  maskable: boolean
}

const PNG_CONTENT_TYPE = "image/png"
const DEFAULT_ICON_SIZE = 32

const ICON_VARIANTS: readonly IconVariant[] = [
  { id: "32", size: 32, maskable: false },
  { id: "192", size: 192, maskable: false },
  { id: "512", size: 512, maskable: false },
  { id: "maskable-192", size: 192, maskable: true },
  { id: "maskable-512", size: 512, maskable: true },
]

const ICON_BY_ID: ReadonlyMap<string, IconVariant> = new Map(ICON_VARIANTS.map((variant) => [variant.id, variant]))

/** Declare every statically generated PNG icon variant served at `/icon/<id>`. */
export function generateImageMetadata() {
  return ICON_VARIANTS.map(({ id, size }) => ({
    id,
    size: { width: size, height: size },
    contentType: PNG_CONTENT_TYPE,
  }))
}

/** Render the requested PNG icon variant from `ICON_VARIANTS`. */
export default async function Icon({ id }: { id: Promise<string> }) {
  const variant = ICON_BY_ID.get(await id)
  return renderBrandIcon(variant?.size ?? DEFAULT_ICON_SIZE, { maskable: variant?.maskable ?? false })
}
