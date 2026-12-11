import NiceModal from '@ebay/nice-modal-react'
import { Box, Stack, Text } from '@mantine/core'
import {
  type AgentModeEntry,
  createMessage,
  type Message,
  type SessionHeader,
  type SessionSettings,
} from '@shared/types'
import { createFileRoute } from '@tanstack/react-router'
import { zodValidator } from '@tanstack/zod-adapter'
import clsx from 'clsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { rendererApplication } from '@/app/renderer-application'
import InputBox, { type InputBoxPayload } from '@/components/InputBox/InputBox'
import HomepageIcon from '@/components/icons/HomepageIcon'
import { contentColumnContainerClassName } from '@/components/layout/contentColumn'
import Page from '@/components/layout/Page'
import { getForceShowNewUserScenarioCardsFlag } from '@/dev/devToolsFlags'
import { clearMessageDraft, messageDraftStorageKey } from '@/hooks/useMessageInput'
import { useIsSmallScreen } from '@/hooks/useScreenChange'
import { getHasCompletedFirstSuccessfulChat } from '@/stores/firstSuccessfulChat'
import { lastUsedModelStore } from '@/stores/lastUsedModelStore'
import { getSessionAgentModeEntry } from '@/stores/session/agent-mode'
import { switchCurrentSession } from '@/stores/session/crud'
import { generate } from '@/stores/session/generation'
import { submitNewUserMessage } from '@/stores/session/messages'
import { settingsStore, useSettingsStore } from '@/stores/settingsStore'
import { useUIStore } from '@/stores/uiStore'
import { NewUserScenarioGrid } from './-new-user-scenarios/NewUserScenarioGrid'
import { type NewUserScenario, newUserScenarios, resolveNewUserScenarioContent } from './-new-user-scenarios/scenarios'
import { getNewChatAssistantFields } from './-newChatSession'

const scenarioAgentModeOff = {
  value: 'off',
  locked: false,
  lockReason: null,
} satisfies AgentModeEntry

export const Route = createFileRoute('/')({
  component: Index,
  validateSearch: zodValidator(
    z.object({
      settings: z.string().optional(),
      folderId: z.string().optional(),
    })
  ),
})

function Index() {
  const { t, i18n } = useTranslation()
  const isSmallScreen = useIsSmallScreen()
  const { folderId } = Route.useSearch()

  const newSessionState = useUIStore((s) => s.newSessionState)
  const setNewSessionState = useUIStore((s) => s.setNewSessionState)
  const addSessionKnowledgeBase = useUIStore((s) => s.addSessionKnowledgeBase)
  const widthFull = useUIStore((s) => s.widthFull)
  const sessionWebBrowsingMap = useUIStore((s) => s.sessionWebBrowsingMap)
  const newSessionWebBrowsingDefault = useUIStore((s) => s.newSessionWebBrowsingDefault)
  const newSessionCommandApprovalModeDefault = useUIStore((s) => s.newSessionCommandApprovalModeDefault)
  const newSessionWorkingDirectoriesDefault = useUIStore((s) => s.newSessionWorkingDirectoriesDefault)
  const setSessionWebBrowsing = useUIStore((s) => s.setSessionWebBrowsing)
  const clearSessionWebBrowsing = useUIStore((s) => s.clearSessionWebBrowsing)
  const sessionAgentModeMap = useUIStore((s) => s.sessionAgentModeMap)
  const clearSessionAgentMode = useUIStore((s) => s.clearSessionAgentMode)
  const [session, setSession] = useState<SessionHeader>(() => {
    const settings = settingsStore.getState().getSettings()
    const model = settings.defaultChatModel
      ? { provider: settings.defaultChatModel.provider, modelId: settings.defaultChatModel.model }
      : lastUsedModelStore.getState().chat
    return { id: 'new', name: 'Untitled', type: 'chat', threadName: '', settings: { ...model } }
  })
  const [systemPrompt, setSystemPrompt] = useState(() => settingsStore.getState().defaultPrompt || '')
  const [hasCompletedFirstSuccessfulChat, setHasCompletedFirstSuccessfulChat] = useState<boolean | null>(null)
  const [forceShowNewUserScenarioCards, setForceShowNewUserScenarioCards] = useState(
    getForceShowNewUserScenarioCardsFlag
  )
  const hasUserSelectedModelRef = useRef(false)

  const defaultChatModel = useSettingsStore((s) => s.defaultChatModel)

  const selectedModel = useMemo(() => {
    if (session.settings?.provider && session.settings?.modelId) {
      return {
        provider: session.settings.provider,
        modelId: session.settings.modelId,
      }
    }
  }, [session.settings?.provider, session.settings?.modelId])

  useEffect(() => {
    let cancelled = false

    setForceShowNewUserScenarioCards(getForceShowNewUserScenarioCardsFlag())

    getHasCompletedFirstSuccessfulChat()
      .then((completed) => {
        if (!cancelled) {
          setHasCompletedFirstSuccessfulChat(completed)
        }
      })
      .catch((error) => {
        console.warn('[new-user-scenarios] failed to resolve first successful chat state:', error)
        if (!cancelled) {
          setHasCompletedFirstSuccessfulChat(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setSession((old) => {
      if (old.settings?.provider && old.settings?.modelId) {
        return old
      }
      const defaultModel = defaultChatModel
        ? {
            provider: defaultChatModel.provider,
            modelId: defaultChatModel.model,
          }
        : undefined
      if (!defaultModel) {
        return old
      }
      return {
        ...old,
        settings: {
          ...(old.settings || {}),
          ...defaultModel,
        },
      }
    })
  }, [defaultChatModel, hasCompletedFirstSuccessfulChat])

  const createPersistedChatSession = useCallback(
    async (options?: {
      name?: string
      threadName?: string
      messages?: Message[]
      settingsPatch?: Partial<SessionSettings>
      settingsOverride?: Partial<SessionSettings>
    }) => {
      // Transient choices made while the chat was "new" win; otherwise new chats
      // continue the last explicit choice remembered from any earlier chat.
      const effectiveApprovalMode = newSessionState.commandApprovalMode ?? newSessionCommandApprovalModeDefault
      const effectiveWorkingDirectories = newSessionState.workingDirectories ?? newSessionWorkingDirectoriesDefault
      const newSession = await rendererApplication.sessions.createSession(
        {
          name: options?.name ?? session.name,
          type: 'chat',
          folderId,
          ...getNewChatAssistantFields(session),
          messages: options?.messages ?? (systemPrompt ? [createMessage('system', systemPrompt)] : []),
          threadName: options?.threadName ?? session.threadName ?? '',
          settings: {
            ...session.settings,
            ...options?.settingsPatch,
            // Bake the exact mode shown while the chat was "new" into the created session, so
            // remembered defaults and transient selections follow the same resolution path.
            agentMode: getSessionAgentModeEntry('new', undefined, sessionAgentModeMap),
            ...(newSessionState.localWorkCapabilities !== undefined
              ? { localWorkCapabilities: newSessionState.localWorkCapabilities }
              : {}),
            // Working directories bound while the chat was still "new" (not yet persisted),
            // falling back to the remembered default from earlier chats.
            ...(effectiveWorkingDirectories?.length ? { workingDirectories: effectiveWorkingDirectories } : {}),
            ...(effectiveApprovalMode
              ? {
                  commandApprovalMode: effectiveApprovalMode,
                  // Keep the legacy flag in lockstep for older readers.
                  ...(effectiveApprovalMode === 'full_access' ? { agentFullAccess: true } : {}),
                }
              : newSessionState.agentFullAccess
                ? { agentFullAccess: true }
                : {}),
            ...options?.settingsOverride,
          },
        }
      )

      // Transfer knowledge base / Work Mode settings from newSessionState to the actual
      // session, then clear it so nothing bleeds into the next new chat. (workingDirectories
      // and the command approval policy are already baked into the created session's settings above;
      // this only clears them.)
      if (newSessionState.knowledgeBase) {
        addSessionKnowledgeBase(newSession.id, newSessionState.knowledgeBase)
      }
      if (
        newSessionState.localWorkCapabilities !== undefined ||
        newSessionState.knowledgeBase ||
        newSessionState.workingDirectories !== undefined ||
        newSessionState.agentFullAccess ||
        newSessionState.commandApprovalMode
      ) {
        setNewSessionState({})
      }

      // Transfer either the transient choice or the remembered new-chat default.
      // Clearing only removes the transient "new" slot; the remembered default remains.
      const newSessionWebBrowsing = sessionWebBrowsingMap.new ?? newSessionWebBrowsingDefault
      if (newSessionWebBrowsing !== undefined) {
        setSessionWebBrowsing(newSession.id, newSessionWebBrowsing)
        clearSessionWebBrowsing('new')
      }

      // Transfer agent mode setting from "new" session to the actual session
      if (sessionAgentModeMap.new) {
        clearSessionAgentMode('new')
      }

      switchCurrentSession(newSession.id)
      clearMessageDraft(messageDraftStorageKey(undefined, true))

      return newSession
    },
    [
      session,
      systemPrompt,
      folderId,
      addSessionKnowledgeBase,
      newSessionState.localWorkCapabilities,
      newSessionState.knowledgeBase,
      newSessionState.workingDirectories,
      newSessionState.agentFullAccess,
      newSessionState.commandApprovalMode,
      newSessionCommandApprovalModeDefault,
      newSessionWorkingDirectoriesDefault,
      setNewSessionState,
      sessionWebBrowsingMap,
      newSessionWebBrowsingDefault,
      setSessionWebBrowsing,
      clearSessionWebBrowsing,
      sessionAgentModeMap,
      clearSessionAgentMode,
    ]
  )

  const handleSubmit = useCallback(
    async ({ constructedMessage, needGenerating = true, onUserMessageReady, settingsPatch }: InputBoxPayload) => {
      const newSession = await createPersistedChatSession({ settingsPatch })

      void submitNewUserMessage(newSession.id, {
        newUserMsg: constructedMessage,
        needGenerating,
        onUserMessageReady,
      })
    },
    [createPersistedChatSession]
  )

  const handleScenarioSelect = useCallback(
    async (scenario: NewUserScenario) => {
      const scenarioContent = resolveNewUserScenarioContent(scenario, i18n.language)
      const assistantMessage = createMessage('assistant', '')
      assistantMessage.generating = true
      const newSession = await createPersistedChatSession({
        name: scenarioContent.sessionTitle,
        threadName: scenarioContent.sessionTitle,
        messages: [
          createMessage('system', scenarioContent.systemPrompt),
          createMessage('user', scenarioContent.firstUserMessage),
          assistantMessage,
        ],
        settingsOverride: { agentMode: scenarioAgentModeOff },
      })

      void generate(newSession.id, assistantMessage, { operationType: 'send_message' })
    },
    [createPersistedChatSession, i18n.language, session.settings?.modelId, t]
  )

  const onSelectModel = useCallback((p: string, m: string) => {
    hasUserSelectedModelRef.current = true
    setSession((old) => ({
      ...old,
      settings: {
        ...(old.settings || {}),
        provider: p,
        modelId: m,
      },
    }))
  }, [])

  const onClickSessionSettings = useCallback(async () => {
    const res: { session: SessionHeader; systemPrompt: string } | undefined = await NiceModal.show('session-settings', {
      session,
      systemPrompt,
    })
    if (res) {
      setSession(res.session)
      setSystemPrompt(res.systemPrompt)
    }
    return true
  }, [session, systemPrompt])

  const showNewUserScenarios =
    forceShowNewUserScenarioCards || hasCompletedFirstSuccessfulChat === false

  return (
    <Page title="">
      <div
        className={clsx('p-0 flex flex-col h-full min-h-0 overflow-hidden', contentColumnContainerClassName(widthFull))}
      >
        <div
          className={clsx('min-h-0 flex-1 overflow-y-auto', 'pb-md')}
        >
          {showNewUserScenarios ? (
            <Stack justify="center" className="min-h-full" py="xl">
              <NewUserScenarioGrid scenarios={newUserScenarios} onSelect={handleScenarioSelect} />
            </Stack>
          ) : (
            <Stack align="center" justify="center" gap="sm" className="min-h-full">
              <HomepageIcon className="h-8" />
              <Text fw="600" size={isSmallScreen ? 'sm' : 'md'}>
                {t('What can I help you with today?')}
              </Text>
            </Stack>
          )}
        </div>

        <Stack gap="sm" className="shrink-0">
          <Box className="relative">
            <InputBox
              sessionType="chat"
              sessionId="new"
              model={selectedModel}
              // fullWidth
              onSelectModel={onSelectModel}
              onClickSessionSettings={onClickSessionSettings}
              onSubmit={handleSubmit}
            />
          </Box>
        </Stack>
      </div>
    </Page>
  )
}
