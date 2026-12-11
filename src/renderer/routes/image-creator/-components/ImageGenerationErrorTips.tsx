import { ActionIcon, Text } from '@mantine/core'
import type { ImageGeneration } from '@shared/types'
import { IconCheck, IconCopy, IconPencil, IconPlayerPlay, IconRefresh } from '@tabler/icons-react'
import { Trans, useTranslation } from 'react-i18next'
import { ErrorNotice, ErrorNoticeAction, ErrorNoticeActions, ErrorNoticeDetails } from '@/components/common/ErrorNotice'
import classes from '@/components/common/ErrorNotice.module.css'
import { AppTooltip as Tooltip } from '@/components/ui/tooltip'
import { useCopied } from '@/hooks/useCopied'

export interface ImageGenerationErrorTipsProps {
  record: ImageGeneration
  onEdit?: () => void
  onRetry: () => void
  /** Set when the record still holds its provider task ID, so the existing task can be polled again without a new request. */
  onResume?: () => void
  isRetrying: boolean
}

type ImageGenerationTaskErrorCode = 'image_generation_failed' | 'image_content_moderation_blocked' | 'ai_provider_error'

function isImageGenerationTaskErrorCode(errorCode: unknown): errorCode is ImageGenerationTaskErrorCode {
  return (
    errorCode === 'image_generation_failed' ||
    errorCode === 'image_content_moderation_blocked' ||
    errorCode === 'ai_provider_error'
  )
}

function ImageGenerationTaskErrorMessage({ errorCode }: { errorCode: ImageGenerationTaskErrorCode }) {
  switch (errorCode) {
    case 'image_content_moderation_blocked':
      return <Trans i18nKey="Please change your prompt or reference images and try again." />
    case 'ai_provider_error':
      return <Trans i18nKey="The AI provider is temporarily unavailable. Please try again later." />
    case 'image_generation_failed':
      return <Trans i18nKey="Image generation failed. Please try again." />
  }
  return null
}

export function ImageGenerationErrorTips({
  record,
  onRetry,
  onEdit,
  onResume,
  isRetrying,
}: ImageGenerationErrorTipsProps) {
  const { t } = useTranslation()

  const imageGenerationTaskErrorCode = isImageGenerationTaskErrorCode(record.errorCode) ? record.errorCode : undefined
  // Task ID leads, so the folded details line shows the identifier support asks for first.
  const errorDebugInfo = [
    record.taskId ? `Task ID: ${record.taskId}` : undefined,
    record.errorItemUuid ? `UUID: ${record.errorItemUuid}` : undefined,
  ].filter((item): item is string => !!item)
  const showErrorDebugInfo = Boolean(imageGenerationTaskErrorCode && errorDebugInfo.length > 0)
  const { copied, copy } = useCopied(errorDebugInfo.join('\n'))
  const isModerationBlocked = record.errorCode === 'image_content_moderation_blocked'
  const title = isModerationBlocked
    ? t('Content not allowed')
    : record.errorCode === 'ai_provider_error'
      ? t('Service temporarily unavailable')
      : t('Generation Failed')

  return (
    <ErrorNotice title={title}>
      {imageGenerationTaskErrorCode ? (
        <Text size="sm" c="chatbox-secondary" lh="20px" className={classes.tip}>
          <ImageGenerationTaskErrorMessage errorCode={imageGenerationTaskErrorCode} />
        </Text>
      ) : (
        <Text size="sm" c="chatbox-secondary" lh="20px" className="whitespace-pre-wrap break-words">
          {record.error}
        </Text>
      )}

      <ErrorNoticeActions>
        {isModerationBlocked && onEdit ? (
          <ErrorNoticeAction icon={IconPencil} onClick={onEdit}>
            {t('Edit prompt')}
          </ErrorNoticeAction>
        ) : onResume ? (
          <>
            <ErrorNoticeAction icon={IconPlayerPlay} disabled={isRetrying} onClick={onResume}>
              {t('Resume Generation')}
            </ErrorNoticeAction>
            <ErrorNoticeAction icon={IconRefresh} tone="secondary" loading={isRetrying} onClick={onRetry}>
              {t('Retry')}
            </ErrorNoticeAction>
          </>
        ) : (
          <ErrorNoticeAction icon={IconRefresh} loading={isRetrying} onClick={onRetry}>
            {t('Retry')}
          </ErrorNoticeAction>
        )}
      </ErrorNoticeActions>

      {showErrorDebugInfo && (
        <ErrorNoticeDetails
          text={errorDebugInfo.join('\n')}
          summary={errorDebugInfo.length > 1 ? `${errorDebugInfo[0]}…` : undefined}
          actions={
            <Tooltip label={copied ? t('Copied') : t('Copy')} withArrow openDelay={500}>
              <ActionIcon
                className={classes.action}
                variant="subtle"
                size="sm"
                color="gray"
                onClick={copy}
                aria-label={t('Copy')}
              >
                {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              </ActionIcon>
            </Tooltip>
          }
        />
      )}
    </ErrorNotice>
  )
}
