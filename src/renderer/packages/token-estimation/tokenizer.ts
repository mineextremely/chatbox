/**
 * Moved to shared so the native mobile shell reuses the exact same token
 * estimation logic (js-tiktoken cl100k_base + DeepSeek heuristics).
 */
import { setTokenizerErrorReporter } from '@shared/token-estimation/tokenizer'
import { getLogger } from '@/lib/utils'

const log = getLogger('tokenizer')

// Keep tokenizer failures visible in the renderer log. (Shared defaults to a
// no-op so it can't import the renderer logger directly.)
setTokenizerErrorReporter((error) => log.error('token-estimation/tokenizer failed', error))

export * from '@shared/token-estimation/tokenizer'
