import { getLogger } from '@/lib/utils'

const log = getLogger('agent-mode')

export interface AgentModeExceptionContext {
  operation:
    | 'suggestion'
    | 'suggestion_model'
    | 'generation'
    | 'tool_pause_continue'
    | 'tool_retry'
    | 'full_access_bypass'
  provider?: string
  model?: string
  agentMode?: string
  fullAccess?: boolean
  toolName?: string
  pauseType?: string
  operationType?: string
}

/** Log an unexpected agent-mode failure locally (no remote reporting). */
export function captureAgentModeException(error: unknown, context: AgentModeExceptionContext) {
  log.error(`agent-mode/${context.operation} failed`, error)
}
