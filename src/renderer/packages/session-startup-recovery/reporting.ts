import platform from '@/platform'
import { type SessionStartupDiagnostic } from './diagnostics'

/**
 * Startup failure reporting used to send an envelope to the official Sentry instance.
 * That transport has been removed: failures are only logged locally by the
 * session startup recovery coordinator.
 */
export async function getDiagnosticEnvironment() {
  const [version, os] = await Promise.all([
    platform.getVersion().catch(() => 'unknown'),
    platform.getPlatform().catch(() => 'unknown'),
  ])
  const safe = (value: string) => (/^[A-Za-z0-9._+ -]{1,80}$/.test(value) ? value : 'unknown')
  return { version: safe(version), platform: `${platform.type}/${safe(os)}` }
}

export async function reportStartupFailure(
  sessionId: string,
  diagnostic: SessionStartupDiagnostic
): Promise<string | undefined> {
  void sessionId
  void diagnostic
  return undefined
}