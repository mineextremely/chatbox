import { Button, Flex, Text } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ScalableIcon } from '@/components/common/ScalableIcon'
import { providerSpotlight } from '@/components/settings/provider/ProviderSpotlight'
import { useProviders } from '@/hooks/useProviders'
import { useIsSmallScreen } from '@/hooks/useScreenChange'

export const Route = createFileRoute('/settings/provider/')({
  component: RouteComponent,
})

export function RouteComponent() {
  const { t } = useTranslation()
  const isSmallScreen = useIsSmallScreen()
  const navigate = useNavigate()
  const { providers } = useProviders()

  useEffect(() => {
    // Open the first provider the user actually configured; with none configured we stay here
    // and show the empty state instead of forcing a preset (e.g. OpenAI) on the user.
    if (isSmallScreen || !providers.length) return
    navigate({ to: '/settings/provider/$providerId', params: { providerId: providers[0].id }, replace: true })
  }, [isSmallScreen, providers, navigate])

  if (isSmallScreen || providers.length) {
    return null
  }

  return (
    <Flex h="100%" direction="column" align="center" justify="center" gap="md" px="lg">
      <Text size="xl" fw={600} className="text-center">
        {t('Model Provider')}
      </Text>
      <Text size="sm" c="dimmed" maw={420} className="text-center">
        {t('Select and configure an AI model provider')}
      </Text>
      <Button leftSection={<ScalableIcon icon={IconPlus} />} onClick={() => providerSpotlight.open()}>
        {t('Add provider')}
      </Button>
    </Flex>
  )
}
