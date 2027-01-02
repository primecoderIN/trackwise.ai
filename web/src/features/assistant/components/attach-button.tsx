// A component of the assistant feature: the composer's attachment controls — a mobile-only one-tap rear-camera
// receipt capture button (< 768px) plus the photo/PDF file picker button. Refuses immediately any file the server
// would refuse (too large, not a photo or PDF). Used by ChatComposer (chat-composer.tsx).

import { Button } from "@primecoderin/fast-ui-react"
import { Camera, Paperclip } from "lucide-react"
import { useTranslations } from "next-intl"
import { useRef, type ChangeEvent } from "react"

import { toast } from "@/shared/lib/toast"

import { attachmentProblem, MAX_RECEIPT_MB, RECEIPT_ACCEPT, RECEIPT_CAMERA_ACCEPT } from "../model/attachments"

interface AttachButtonProps {
  /** A run is in progress: no file can be chosen. */
  disabled: boolean
  /** Called with a chosen file that may be attached. */
  onAttach: (file: File) => void
}

/**
 * Mobile one-tap camera receipt scanner (`md:hidden`, `capture="environment"`) and universal file attach button.
 * Invalid files show a localized toast immediately; the server still validates the uploaded bytes.
 */
export function AttachButton({ disabled, onAttach }: AttachButtonProps) {
  const t = useTranslations("assistant")
  const picker = useRef<HTMLInputElement>(null)
  const cameraPicker = useRef<HTMLInputElement>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Clear input value so re-selecting the same file after removing it still triggers `onChange`.
    event.target.value = ""
    if (!file) return
    const problem = attachmentProblem(file)
    if (problem) {
      toast.error(t(`composer.${problem}`, { name: file.name, max: MAX_RECEIPT_MB }))
      return
    }
    onAttach(file)
  }

  return (
    <div className="flex items-center gap-1">
      <input
        ref={cameraPicker}
        type="file"
        accept={RECEIPT_CAMERA_ACCEPT}
        capture="environment"
        hidden
        aria-label={t("composer.scanCamera")}
        onChange={handleChange}
      />
      <Button
        type="button"
        variant="secondary"
        size="small"
        icon={<Camera />}
        aria-label={t("composer.scanCamera")}
        title={t("composer.scanCamera")}
        disabled={disabled}
        onClick={() => cameraPicker.current?.click()}
        className="md:hidden"
      />
      <input
        ref={picker}
        type="file"
        accept={RECEIPT_ACCEPT}
        hidden
        aria-label={t("composer.attach")}
        onChange={handleChange}
      />
      <Button
        type="button"
        variant="icon"
        size="small"
        icon={<Paperclip />}
        aria-label={t("composer.attach")}
        title={t("composer.attach")}
        disabled={disabled}
        onClick={() => picker.current?.click()}
      />
    </div>
  )
}
