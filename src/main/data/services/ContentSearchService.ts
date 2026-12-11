import { messageService } from '@data/services/MessageService'
import { loggerService } from '@logger'
import { DataApiErrorFactory, ErrorCode, isDataApiError, toDataApiError } from '@shared/data/api/errors'
import type { ContentSearchGroup, ContentSearchQuery, ContentSearchResponse } from '@shared/data/api/schemas/search'
import {
  CONTENT_SEARCH_DEFAULT_LIMIT_PER_SOURCE,
  CONTENT_SEARCH_MAX_LIMIT_PER_SOURCE
} from '@shared/data/api/schemas/search'

const logger = loggerService.withContext('ContentSearchService')

const sourceType = 'topic-message'

function toSourceCursorError(error: unknown): unknown {
  if (!isDataApiError(error) || error.code !== ErrorCode.VALIDATION_ERROR) return error

  const details = error.details as { fieldErrors?: Record<string, string[]> } | undefined
  const cursorErrors = details?.fieldErrors?.cursor
  if (!cursorErrors) return error

  return DataApiErrorFactory.validation({ [`cursors.${sourceType}`]: cursorErrors }, error.message)
}

function withSourceContext(error: unknown) {
  const sourcedError = toSourceCursorError(error)
  if (!isDataApiError(sourcedError)) {
    return toDataApiError(sourcedError, `content search source ${sourceType}`)
  }

  const details = sourcedError.details as { fieldErrors?: Record<string, string[]> } | undefined
  if (sourcedError.code === ErrorCode.VALIDATION_ERROR && details?.fieldErrors?.[`cursors.${sourceType}`]) {
    return sourcedError
  }

  return DataApiErrorFactory.create(
    sourcedError.code,
    `content search source ${sourceType} failed: ${sourcedError.message}`,
    sourcedError.details,
    sourcedError.requestContext
  )
}

function searchTopicMessages(query: ContentSearchQuery, limit: number): ContentSearchGroup {
  try {
    const filter = query.filters?.[sourceType]
    const result = messageService.search({
      q: query.q,
      ...(filter?.topicId ? { topicId: filter.topicId } : {}),
      cursor: query.cursors?.[sourceType],
      limit,
      createdAtFrom: query.createdAtFrom
    })
    return { sourceType, items: result.items, nextCursor: result.nextCursor }
  } catch (error) {
    logger.error('content search source failed', { sourceType, error })
    throw withSourceContext(error)
  }
}

export class ContentSearchService {
  search(query: ContentSearchQuery): ContentSearchResponse {
    const limit = Math.min(
      query.limitPerSource ?? CONTENT_SEARCH_DEFAULT_LIMIT_PER_SOURCE,
      CONTENT_SEARCH_MAX_LIMIT_PER_SOURCE
    )

    const groups = query.sources && !query.sources.includes(sourceType) ? [] : [searchTopicMessages(query, limit)]

    return {
      query: query.q,
      groups
    }
  }
}

export const contentSearchService = new ContentSearchService()
