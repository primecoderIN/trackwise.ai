// A component of the assistant feature: an attached receipt chip with clickable thumbnail preview opening
// fast-ui-react's ImageLightbox (zoom & 90° rotation) before sending, plus an accessible remove action.

import { ImageLightbox, type ImageLightboxLabels } from "@primecoderin/fast-ui-react"
import { useDisclosure } from "@primecoderin/fast-ui-react/hooks"
import { FileText, Paperclip, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useState } from "react"

import { cn } from "@/shared/lib/utils"

interface AttachedFileProps {
  /** The file's name: the user's own data, shown as it is. */
  name: string
  /** Optional local File object (in composer) used to show an image thumbnail and zoomable lightbox preview. */
  file?: File
  /** In the composer: removes the attachment before it's sent. Left out in a sent message. */
  onRemove?: () => void
}

/** One attached receipt chip with zoomable/rotatable ImageLightbox preview for image files and remove action. */
export function AttachedFile({ name, file, onRemove }: AttachedFileProps) {
  const t = useTranslations("assistant")
  const lightbox = useDisclosure()
  const isImage = Boolean(file && file.type.startsWith("image/"))
  const isPdf = name.toLowerCase().endsWith(".pdf")
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null)
  const previewUrl = file && isImage && preview?.file === file ? preview.url : null

  useEffect(() => {
    if (!file || !isImage) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") setPreview({ file, url: reader.result })
    }
    reader.readAsDataURL(file)
    return () => reader.abort()
  }, [file, isImage])

  const lightboxLabels = useMemo<ImageLightboxLabels>(
    () => ({
      dialog: t("lightbox.dialog"),
      close: t("lightbox.close"),
      previous: t("lightbox.previous"),
      next: t("lightbox.next"),
      zoomIn: t("lightbox.zoomIn"),
      zoomOut: t("lightbox.zoomOut"),
      rotateLeft: t("lightbox.rotateLeft"),
      rotateRight: t("lightbox.rotateRight"),
    }),
    [t],
  )

  return (
    <>
      <span
        className={cn(
          "inline-flex max-w-full items-center gap-2 rounded-xl border border-border/80 px-2.5 py-1.5 text-xs shadow-2xs",
          "bg-muted/40 text-foreground",
        )}
      >
        {isImage ? (
          previewUrl ? (
            <button
              type="button"
              onClick={lightbox.onOpen}
              aria-label={t("lightbox.previewReceipt", { name })}
              className="shrink-0 cursor-zoom-in overflow-hidden rounded-md border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <img src={previewUrl} alt="" className="size-7 object-cover" />
            </button>
          ) : (
            // Same footprint as the thumbnail, so the chip doesn't grow when the file has been read.
            <span aria-hidden="true" className="size-7.5 shrink-0 animate-pulse rounded-[2px] border bg-muted" />
          )
        ) : isPdf ? (
          <FileText className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        ) : (
          <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="truncate font-medium" title={name}>
          <span className="sr-only">{t("transcript.attached", { name })}</span>
          <span aria-hidden="true">{name}</span>
        </span>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={t("composer.removeAttachment", { name })}
            className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="size-3.5" />
          </button>
        )}
      </span>

      {previewUrl && (
        <ImageLightbox
          open={lightbox.open}
          onOpenChange={lightbox.onOpenChange}
          images={[{ src: previewUrl, alt: name, caption: name }]}
          showThumbnails={false}
          labels={lightboxLabels}
        />
      )}
    </>
  )
}
