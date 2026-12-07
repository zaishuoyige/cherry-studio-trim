import type { AgentEntity } from '@shared/data/api/schemas/agents'
import type { AgentSessionEntity } from '@shared/data/api/schemas/agentSessions'

import { isAutomationSkillAvailable } from './automationSkills'
import { skillService } from './SkillService'

export async function listPiSessionSkillSources(agent: AgentEntity, session: AgentSessionEntity) {
  const [skills, workspaceSkillPaths] = await Promise.all([
    skillService.list({ agentId: agent.id }),
    skillService.listLocalSkillPaths(session.workspace.path)
  ])
  const enabledSkills = skills.filter((skill) => skill.isEnabled && isAutomationSkillAvailable(skill))
  return { enabledSkills, workspaceSkillPaths }
}
