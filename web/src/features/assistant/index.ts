// The assistant feature's public API: the app imports ONLY from "@/features/assistant".

export type { AssistantUiState, UiEffectListener } from "./api/agent-events"
export { LazyChatPanel as ChatPanel } from "./components/lazy-chat-panel"
export { useAssistant } from "./model/assistant-context"
export { AssistantProvider } from "./model/assistant-provider"
