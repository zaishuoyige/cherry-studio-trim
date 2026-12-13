import {
  agentSessionMessagePartTable,
  agentSessionMessageTable,
  type InsertAgentSessionMessageRow
} from '@data/db/schemas/agentSessionMessage'
import type { DbOrTx } from '@data/db/types'
import type { CherryMessagePart } from '@shared/data/types/message'

import { seedSessionRoot } from './messageTree'

export type AgentSessionMessageFixture = Omit<InsertAgentSessionMessageRow, 'data'> & {
  data: InsertAgentSessionMessageRow['data'] & { parts?: CherryMessagePart[] }
}

/**
 * Seeds archived agent-session messages with ordered part rows and their searchable text.
 */
export function insertAgentSessionMessages(
  db: DbOrTx,
  fixtures: AgentSessionMessageFixture | readonly AgentSessionMessageFixture[]
): void {
  for (const fixture of Array.isArray(fixtures) ? fixtures : [fixtures]) {
    const { parts = [], ...data } = fixture.data
    const inserted = db
      .insert(agentSessionMessageTable)
      .values({
        ...fixture,
        parentId: fixture.parentId ?? seedSessionRoot(db, fixture.sessionId),
        data,
        searchableText: parts
          .filter((part) => part.type === 'text')
          .map((part) => part.text)
          .join('\n')
      })
      .returning({ id: agentSessionMessageTable.id, updatedAt: agentSessionMessageTable.updatedAt })
      .get()
    if (parts.length === 0) continue
    db.insert(agentSessionMessagePartTable)
      .values(
        parts.map((payload, seq) => ({
          sessionId: fixture.sessionId,
          messageId: inserted.id,
          seq,
          type: payload.type,
          payload,
          createdAt: inserted.updatedAt,
          updatedAt: inserted.updatedAt
        }))
      )
      .run()
  }
}
