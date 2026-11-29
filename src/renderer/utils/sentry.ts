import { getLogger } from '@/lib/utils'

const log = getLogger('error-reporting')

export interface ReportErrorContext {
  domain: string
  extras?: Record<string, unknown>
  handled?: boolean
  operation: string
  priority?: 'critical' | 'high' | 'normal'
  tags?: Record<string, string | number | boolean>
}

/** Log an unexpected renderer failure locally. Expected user/API/network failures
 * should stay in local logs and user-facing UI. */
export function reportError(error: unknown, context: ReportErrorContext): void {
  log.error(`${context.domain}/${context.operation} failed`, { ...context.extras }, error)
}
