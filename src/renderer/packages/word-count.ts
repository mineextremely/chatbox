import { getLogger } from '@/lib/utils'
import { countWord as sharedCountWord } from '../../shared/utils/word_count'

const log = getLogger('word-count')

/**
 * Renderer 层的 countWord 包装器，包含本地错误日志
 */
export function countWord(data: string): number {
  try {
    return sharedCountWord(data)
  } catch (e) {
    log.error('token-estimation/count_words failed', e)
    return -1
  }
}
