import { and, count, desc, eq, inArray, isNotNull, isNull, type SQL, sql } from 'drizzle-orm'

import { application } from '@application'
import { notifyDataApiDataChange } from '@data/dataApiDataChange'
import { artifactTable } from '@data/db/schemas/artifact'
import { fileEntryTable } from '@data/db/schemas/file'
import { topicTable } from '@data/db/schemas/topic'
import {
  ARTIFACT_LIST_LIMIT,
  type ArtifactKind,
  type ArtifactList,
  type ListArtifactsQuery
} from '@shared/data/api/schemas/artifacts'
import { FILE_TYPE } from '@shared/types/file'
import { fileTypeMap } from '@shared/utils/file'

import { timestampToISO } from './utils/rowMappers'

export type ArtifactOwner = { assistantId: string }

const PAGE_EXTENSIONS = ['html', 'htm', 'md', 'markdown', 'mdx']
const MEDIA_TYPES = new Set<string>([FILE_TYPE.IMAGE, FILE_TYPE.AUDIO, FILE_TYPE.VIDEO])
const MEDIA_EXTENSIONS = [
  ...Object.entries(fileTypeMap)
    .filter(([, type]) => MEDIA_TYPES.has(type))
    .map(([extension]) => extension),
  'avif',
  'ico',
  'svg'
]

function getArtifactKind(fileName: SQL): SQL<ArtifactKind> {
  const lowerName = sql`lower(${fileName})`
  const matchesExtension = (extensions: readonly string[]) =>
    sql.join(
      extensions.map((extension) => sql`${lowerName} GLOB ${`*[^/\\].${extension}`}`),
      sql` OR `
    )
  return sql<ArtifactKind>`CASE
    WHEN ${matchesExtension(PAGE_EXTENSIONS)} THEN 'page'
    WHEN ${matchesExtension(MEDIA_EXTENSIONS)} THEN 'media'
    ELSE 'file'
  END`
}

export class ArtifactService {
  private get db() {
    return application.get('DbService').getDb()
  }

  recordTopicFiles(topicId: string, fileEntryIds: readonly string[]): void {
    if (!fileEntryIds.length) return
    const reportedAt = Date.now()
    const assistantId = application.get('DbService').withWriteTx((tx) => {
      const topic = tx
        .select({ assistantId: topicTable.assistantId })
        .from(topicTable)
        .where(eq(topicTable.id, topicId))
        .get()
      if (!topic?.assistantId) return null
      const files = tx
        .select({
          id: fileEntryTable.id,
          name: fileEntryTable.name,
          ext: fileEntryTable.ext,
          size: fileEntryTable.size
        })
        .from(fileEntryTable)
        .where(inArray(fileEntryTable.id, [...fileEntryIds]))
        .all()
      if (!files.length) return null
      tx.insert(artifactTable)
        .values(
          files.map((file) => {
            const title = file.ext ? `${file.name}.${file.ext}` : file.name
            return { topicId, reportedAt, fileEntryId: file.id, title, size: file.size }
          })
        )
        .run()
      return topic.assistantId
    })
    if (assistantId)
      notifyDataApiDataChange([
        { endpoint: '/assistants/:id/artifacts', kind: 'membership', routeParams: { id: assistantId } }
      ])
  }

  /** Outputs from the owner's live sessions or topics, newest first, with the totals of every kind. */
  list(owner: ArtifactOwner, query: ListArtifactsQuery = {}): ArtifactList {
    const source = {
      owned: eq(topicTable.assistantId, owner.assistantId),
      table: topicTable,
      join: eq(topicTable.id, artifactTable.topicId),
      live: and(isNull(topicTable.deletedAt), isNotNull(fileEntryTable.id), isNull(fileEntryTable.deletedAt)),
      id: topicTable.id,
      name: topicTable.name
    }
    const where = (...extra: (SQL | undefined)[]) => and(source.owned, source.live, ...extra)
    const fileJoin = and(eq(fileEntryTable.id, artifactTable.fileEntryId), eq(fileEntryTable.origin, 'internal'))
    const kind = getArtifactKind(
      sql`coalesce(${artifactTable.path}, ${fileEntryTable.name} || '.' || nullif(${fileEntryTable.ext}, ''), ${fileEntryTable.name})`
    )

    const rows = this.db
      .select({
        artifact: artifactTable,
        kind,
        sourceId: source.id,
        sourceName: source.name
      })
      .from(artifactTable)
      .innerJoin(source.table, source.join)
      .leftJoin(fileEntryTable, fileJoin)
      .where(where(query.kind ? eq(kind, query.kind) : undefined))
      .orderBy(desc(artifactTable.reportedAt), desc(sql`${artifactTable}.rowid`))
      .limit(ARTIFACT_LIST_LIMIT)
      .all()
    const totals = this.db
      .select({ kind, count: count() })
      .from(artifactTable)
      .innerJoin(source.table, source.join)
      .leftJoin(fileEntryTable, fileJoin)
      .where(where())
      .groupBy(kind)
      .all()

    const counts = { all: 0, page: 0, media: 0, file: 0 }
    for (const total of totals) {
      counts[total.kind] = total.count
      counts.all += total.count
    }
    return {
      items: rows.map(({ artifact, kind, sourceId, sourceName }) => ({
        id: artifact.id,
        sourceId,
        sourceName,
        fileEntryId: artifact.fileEntryId ?? undefined,
        title: artifact.title,
        kind,
        size: artifact.size ?? undefined,
        reportedAt: timestampToISO(artifact.reportedAt)
      })),
      counts
    }
  }
}

export const artifactService = new ArtifactService()
