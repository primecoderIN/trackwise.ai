// The Settings page's "Access tokens" card: the person's tokens, "New token", and a copyable MCP client
// configuration snippet rendered with fast-ui-react's CodeBlock. Part of the account feature (components/tokens/).

import { Card, CodeBlock, type CodeBlockLabels } from "@primecoderin/fast-ui-react"
import { useHydrated } from "@primecoderin/fast-ui-react/hooks"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/card-parts"
import { EmptyState } from "@/shared/components/empty-state"

import { useAccessTokens } from "../../queries"
import { SectionCard } from "../section-card"
import { CreateTokenDialog } from "./create-token-dialog"
import { TokenRow } from "./token-row"

function buildMcpConfigSnippet(origin: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        trackwise: {
          url: `${origin}/mcp`,
          headers: {
            Authorization: "Bearer <YOUR_ACCESS_TOKEN>",
          },
        },
      },
    },
    null,
    2,
  )
}

/** The list of the person's access tokens (never the tokens themselves), plus a ready-to-copy MCP JSON config. */
export function TokensCard() {
  const t = useTranslations("account")
  const tCommon = useTranslations("common")
  const hydrated = useHydrated()
  const tokens = useAccessTokens()

  const origin = hydrated ? window.location.origin : "https://your-app.example.com"
  const mcpSnippet = useMemo(() => buildMcpConfigSnippet(origin), [origin])
  const codeLabels = useMemo<CodeBlockLabels>(
    () => ({
      copy: tCommon("ui.copy"),
      copied: tCommon("ui.copied"),
      toggleWrap: tCommon("ui.toggleWrap"),
    }),
    [tCommon],
  )

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title={t("tokens.title")}
        description={t("tokens.description")}
        query={tokens}
        loadFailed={t("tokens.loadFailed")}
        action={<CreateTokenDialog />}
      >
        {(items) =>
          items.length === 0 ? (
            <EmptyState message={t("tokens.none")} />
          ) : (
            <ul className="divide-y">
              {items.map((token) => (
                <TokenRow key={token.id} token={token} />
              ))}
            </ul>
          )
        }
      </SectionCard>

      <Card>
        <CardHeader>
          <CardTitle>{t("tokens.mcpConfigTitle")}</CardTitle>
          <CardDescription>{t("tokens.mcpConfigHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock
            code={mcpSnippet}
            language="json"
            filename="mcp.json"
            showLineNumbers={false}
            labels={codeLabels}
            className="[&_button:last-child]:min-w-20 [&_button:last-child]:justify-center"
          />
        </CardContent>
      </Card>
    </div>
  )
}
