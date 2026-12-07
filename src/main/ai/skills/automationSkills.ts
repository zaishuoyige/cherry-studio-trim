import type { InstalledSkill } from '@shared/data/api/schemas/skills'

export function isAutomationSkillAvailable(skill: Pick<InstalledSkill, 'source' | 'folderName'>): boolean {
  if (skill.source !== 'builtin') return true
  return skill.folderName !== 'cherry-browser' && skill.folderName !== 'cherry-computer'
}
