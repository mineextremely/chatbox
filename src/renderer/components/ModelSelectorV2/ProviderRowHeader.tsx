import { Text } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import clsx from 'clsx'
import { ScalableIcon } from '../common/ScalableIcon'
import ProviderIcon from '../icons/ProviderIcon'

export function ProviderRowHeader({
  provider,
  modelCount,
  collapsed,
  onToggle,
}: {
  provider: { id: string; name: string; isCustom?: boolean }
  modelCount: number
  collapsed: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={clsx(
        'w-full flex items-center gap-2 border-0 border-b border-solid text-chatbox-tint-primary cursor-pointer transition-colors focus:outline-none focus-visible:outline-none',
        'h-10 px-2.5 border-chatbox-border-primary bg-transparent hover:bg-chatbox-background-secondary-hover'
      )}
    >
      <ScalableIcon
        icon={IconChevronDown}
        size={15}
        className={clsx('transition-transform', collapsed && '-rotate-90')}
      />
      <span className="flex items-center justify-center flex-shrink-0">
        <ProviderIcon provider={provider.id} size={18} />
      </span>
      <Text span fw={650} size="sm" lh={1.2} className="min-w-0 flex-1 text-left truncate">
        {provider.name}
      </Text>
      <Text span size="xs" c="chatbox-tertiary">
        {modelCount}
      </Text>
    </button>
  )
}
