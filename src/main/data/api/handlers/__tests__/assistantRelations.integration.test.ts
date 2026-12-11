import { setupTestDatabase } from '@test-helpers/db'
import { beforeEach, describe, expect, it } from 'vitest'

import { assistantHandlers } from '@data/api/handlers/assistants'
import { assistantTable } from '@data/db/schemas/assistant'
import { assistantMcpServerTable } from '@data/db/schemas/assistantRelations'
import { mcpServerTable } from '@data/db/schemas/mcpServer'
import { assistantDataService } from '@data/services/AssistantService'

describe('Assistant relation writes with duplicate IDs', () => {
  const dbh = setupTestDatabase()

  beforeEach(() => {
    for (const id of ['old', 'keep', 'new']) {
      dbh.db.insert(mcpServerTable).values({ id, name: id }).run()
    }
  })

  function relationRows() {
    return dbh.db
      .select()
      .from(assistantMcpServerTable)
      .all()
      .map((row) => ({ id: row.mcpServerId, createdAt: row.createdAt, updatedAt: row.updatedAt }))
  }

  function snapshot() {
    return {
      assistants: dbh.db.select().from(assistantTable).all(),
      mcp: dbh.db.select().from(assistantMcpServerTable).all()
    }
  }

  it('creates one binding per ID and returns unique IDs in first-occurrence order', async () => {
    const body = { name: 'Assistant', mcpServerIds: ['new', 'keep', 'new', 'keep'] }

    const result = await assistantHandlers['/assistants'].POST({ body })

    expect(result).toMatchObject({ name: 'Assistant', mcpServerIds: ['new', 'keep'] })
    const rows = dbh.db.select().from(assistantTable).all()
    expect(rows).toHaveLength(1)
    expect(assistantDataService.getById(rows[0].id).mcpServerIds.sort()).toEqual(['keep', 'new'])
    expect(
      relationRows()
        .map((row) => row.id)
        .sort()
    ).toEqual(['keep', 'new'])
    expect(body.mcpServerIds).toEqual(['new', 'keep', 'new', 'keep'])
  })

  it('replaces bindings with unique IDs while preserving retained timestamps', async () => {
    const assistant = assistantDataService.create({
      name: 'Before',
      mcpServerIds: ['old', 'keep']
    })
    dbh.db.update(assistantMcpServerTable).set({ createdAt: 1000, updatedAt: 2000 }).run()
    const body = { name: 'After', mcpServerIds: ['keep', 'new', 'new', 'keep'] }

    const result = await assistantHandlers['/assistants/:id'].PATCH({ params: { id: assistant.id }, body })

    expect(result).toMatchObject({ name: 'After', mcpServerIds: ['keep', 'new'] })
    expect(assistantDataService.getById(assistant.id)).toMatchObject({ name: 'After', mcpServerIds: ['keep', 'new'] })
    expect(
      relationRows()
        .map((row) => row.id)
        .sort()
    ).toEqual(['keep', 'new'])
    expect(relationRows().find((row) => row.id === 'keep')).toEqual({
      id: 'keep',
      createdAt: 1000,
      updatedAt: 2000
    })
    expect(body.mcpServerIds).toEqual(['keep', 'new', 'new', 'keep'])
  })

  it('returns unique IDs for repeated existing bindings without rewriting them', async () => {
    const assistant = assistantDataService.create({ name: 'Assistant', mcpServerIds: ['keep'] })
    const before = snapshot()
    const changes = dbh.sqlite.prepare('SELECT total_changes()').pluck().get()

    const result = await assistantHandlers['/assistants/:id'].PATCH({
      params: { id: assistant.id },
      body: { mcpServerIds: ['keep', 'keep'] }
    })

    expect(result).toMatchObject({ mcpServerIds: ['keep'] })
    expect(snapshot()).toEqual(before)
    expect(dbh.sqlite.prepare('SELECT total_changes()').pluck().get()).toBe(changes)
  })

  it('rolls creation back when a repeated list also contains a missing foreign key', async () => {
    await expect(
      assistantHandlers['/assistants'].POST({ body: { name: 'Invalid', mcpServerIds: ['keep', 'keep', 'missing'] } })
    ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_FOREIGNKEY' })

    expect(snapshot()).toEqual({ assistants: [], mcp: [] })
  })
})
