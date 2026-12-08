import type { SettingsSearchEntry } from '../settingsSearch/types'

// Data settings switches its panels via component state, not sub-routes, so
// each entry carries the owning panel key — jumps navigate as /settings/data?panel=<key>
// and DataSettings mounts that panel before the anchor lookup. Conditional rows
// (v1 remigration) and modal-only actions stay out per D8.
export const route = '/settings/data'

export const entries: SettingsSearchEntry[] = [
  {
    anchorId: 'data-backup-restore',
    titleKey: 'settings.general.backup.title',
    panel: 'data',
    groupKey: 'settings.data.title'
  },
  {
    anchorId: 'data-skip-file-data',
    titleKey: 'settings.data.backup.skip_file_data_title',
    panel: 'data',
    groupKey: 'settings.data.title'
  },
  {
    anchorId: 'data-app-data',
    titleKey: 'settings.data.app_data.label',
    panel: 'data',
    groupKey: 'settings.data.data.title',
    aliases: ['data directory', '数据目录']
  },
  {
    anchorId: 'data-app-logs',
    titleKey: 'settings.data.app_logs.label',
    panel: 'data',
    groupKey: 'settings.data.data.title',
    aliases: ['logs', '日志']
  },
  {
    anchorId: 'data-clear-cache',
    titleKey: 'settings.data.clear_cache.title',
    panel: 'data',
    groupKey: 'settings.data.data.title',
    aliases: ['cache', '缓存']
  },
  {
    anchorId: 'data-reset',
    titleKey: 'settings.data.data_reset.title',
    panel: 'data',
    groupKey: 'settings.data.data.title',
    aliases: ['reset', '恢复出厂', '清空数据']
  },
  {
    anchorId: 'local-backup-directory',
    titleKey: 'settings.data.local.directory.label',
    panel: 'local_backup',
    groupKey: 'settings.data.local.title'
  },
  {
    anchorId: 'export-image',
    titleKey: 'settings.data.export_menu.image',
    panel: 'export_menu',
    groupKey: 'settings.data.export_menu.title'
  },
  {
    anchorId: 'export-markdown',
    titleKey: 'settings.data.export_menu.markdown',
    panel: 'export_menu',
    groupKey: 'settings.data.export_menu.title'
  },
  {
    anchorId: 'export-docx',
    titleKey: 'settings.data.export_menu.docx',
    panel: 'export_menu',
    groupKey: 'settings.data.export_menu.title'
  },
  {
    anchorId: 'export-plain-text',
    titleKey: 'settings.data.export_menu.plain_text',
    panel: 'export_menu',
    groupKey: 'settings.data.export_menu.title'
  },
  {
    anchorId: 'markdown-export-path',
    titleKey: 'settings.data.markdown_export.path',
    panel: 'markdown_export',
    groupKey: 'settings.data.markdown_export.title'
  },
  {
    anchorId: 'markdown-export-model-name',
    titleKey: 'settings.data.markdown_export.show_model_name.title',
    panel: 'markdown_export',
    groupKey: 'settings.data.markdown_export.title'
  },
  {
    anchorId: 'markdown-export-model-provider',
    titleKey: 'settings.data.markdown_export.show_model_provider.title',
    panel: 'markdown_export',
    groupKey: 'settings.data.markdown_export.title'
  },
  {
    anchorId: 'markdown-export-citations',
    titleKey: 'settings.data.markdown_export.standardize_citations.title',
    panel: 'markdown_export',
    groupKey: 'settings.data.markdown_export.title'
  },
  {
    anchorId: 'markdown-export-topic-naming',
    titleKey: 'settings.data.message_title.use_topic_naming.title',
    panel: 'markdown_export',
    groupKey: 'settings.data.markdown_export.title'
  }
]
