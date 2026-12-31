// What the "new access token" dialog shows once the token is made: the token itself, this once, with Copy
// powered by fast-ui-react's useClipboard. Part of the account feature (components/tokens/).

import { Button } from "@primecoderin/fast-ui-react"
import { useClipboard } from "@primecoderin/fast-ui-react/hooks"
import { Check, Copy } from "lucide-react"
import { useTranslations } from "next-intl"

import { toast } from "@/shared/lib/toast"

interface TokenCreatedProps {
  /** The new token, as the server sent it. */
  token: string
}

/** The token in a read-only box (focusing it selects it all) with a Copy button. */
export function TokenCreated({ token }: TokenCreatedProps) {
  const t = useTranslations("account")
  const { copy, copied } = useClipboard({ timeoutMs: 2000 })

  // The clipboard can refuse (an insecure page, a denied permission): then the person copies it by hand.
  async function handleCopy() {
    const ok = await copy(token)
    if (ok) toast.success(t("newToken.copied"))
    else toast.error(t("newToken.copyFailed"))
  }

  return (
    <div className="grid gap-1.5">
      <label htmlFor="token-value" className="text-xs font-semibold text-fg">
        {t("newToken.token")}
      </label>
      <div className="flex gap-2">
        <input
          id="token-value"
          readOnly
          autoComplete="off"
          spellCheck={false}
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-subtle px-3 font-mono text-sm text-fg outline-none focus-visible:border-primary-active focus-visible:ring-2 focus-visible:ring-focus"
          value={token}
          onFocus={(event) => event.target.select()}
        />
        <Button variant="secondary" icon={copied ? <Check /> : <Copy />} onClick={() => void handleCopy()}>
          {t("newToken.copy")}
        </Button>
      </div>
    </div>
  )
}
