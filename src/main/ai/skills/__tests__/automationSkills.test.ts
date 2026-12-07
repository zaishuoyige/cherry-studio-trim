import { describe, expect, it } from 'vitest'

import { isAutomationSkillAvailable } from '../automationSkills'

describe('automation skill capability routing', () => {
  it('excludes bundled browser and desktop control while preserving unrelated and user-owned skills', () => {
    const skills = [
      { source: 'builtin', folderName: 'cherry-browser' },
      { source: 'builtin', folderName: 'cherry-computer' },
      { source: 'builtin', folderName: 'cherry-tool-guide' },
      { source: 'local', folderName: 'cherry-computer' }
    ] as const
    expect(skills.filter(isAutomationSkillAvailable)).toEqual([skills[2], skills[3]])
  })
})
