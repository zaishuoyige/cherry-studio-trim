import { Bug } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge, Button, Divider } from '@cherrystudio/ui'
import AppLogo from '@renderer/assets/images/logo.png'
import LogoAvatar from '@renderer/components/icons/LogoAvatar'
import SandboxDialog from '@renderer/components/sandbox/SandboxDialog'
import {
  SettingGroup,
  SettingRow,
  SettingRowTitle,
  SettingsContentColumn
} from '@renderer/components/SettingsPrimitives'
import { useTheme } from '@renderer/hooks/useTheme'
import { ipcApi } from '@renderer/ipc'

function AboutSettings() {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const [version, setVersion] = useState('')
  const [sandboxOpen, setSandboxOpen] = useState(false)

  useEffect(() => {
    void ipcApi.request('app.get_info').then((info) => setVersion(info.version))
  }, [])

  return (
    <SettingsContentColumn theme={theme}>
      <SettingGroup theme={theme}>
        <div className="flex items-center gap-3 py-1">
          <LogoAvatar logo={AppLogo} size={72} className="rounded-full" alt="" />
          <div className="flex min-h-18 flex-col items-start justify-center">
            <div className="mb-1 text-lg font-bold text-foreground">Cherry Studio</div>
            <div className="text-muted-foreground text-sm">{t('settings.about.description')}</div>
            <Badge className="mt-1.5 rounded-md border-primary/20 bg-primary/10 px-1.5 py-0 text-[11px] leading-4 text-primary">
              v{version}
            </Badge>
          </div>
        </div>
      </SettingGroup>
      <SettingGroup theme={theme}>
        <AboutActionRow
          id="setting-about-debug-tools"
          icon={<Bug className="size-4.5" />}
          title={t('settings.about.debug.title')}
          actionLabel={t('settings.about.debug.open')}
          onAction={() => ipcApi.request('system.toggle_dev_tools')}
        />
        <Divider className="my-3" />
        <AboutActionRow
          id="setting-about-sandbox"
          icon={<Bug className="size-4.5" />}
          title={t('settings.about.sandbox.title')}
          actionLabel={t('common.open')}
          onAction={() => setSandboxOpen(true)}
        />
      </SettingGroup>
      <SandboxDialog open={sandboxOpen} onOpenChange={setSandboxOpen} />
    </SettingsContentColumn>
  )
}

function AboutActionRow({
  actionLabel,
  icon,
  id,
  onAction,
  title
}: {
  actionLabel: ReactNode
  icon: ReactNode
  id?: string
  onAction: () => void | Promise<void>
  title: string
}) {
  return (
    <SettingRow id={id} className={id ? 'scroll-mt-6 gap-3' : 'gap-3'}>
      <SettingRowTitle className="gap-2.5">
        {icon}
        {title}
      </SettingRowTitle>
      <Button size="sm" onClick={() => void onAction()} variant="outline">
        {actionLabel}
      </Button>
    </SettingRow>
  )
}

export default AboutSettings
