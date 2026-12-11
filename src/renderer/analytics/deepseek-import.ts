import type { DeepSeekImportResult } from '@chatbox/core/importers/deepseek'

export type DeepSeekImportSource = 'zip' | 'link'
type ImportButton =
  | { content: 'data_backup' | 'deepseek_import' | 'deepseek_import_zip' }
  | { content: 'deepseek_import_start' | 'deepseek_import_cancel'; type: DeepSeekImportSource }

// Local builds ship without analytics; the import flow keeps the hooks as no-ops.
export function trackDeepSeekImportClick(_button: ImportButton): void {}

export function trackDeepSeekImportResult(
  _source: DeepSeekImportSource,
  _result: Pick<DeepSeekImportResult, 'cancelled' | 'error' | 'importedSessions'>
): void {}
