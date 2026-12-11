import { application } from '@application'
import type { CacheCleanupGroupResult, CacheCleanupSizeSnapshot } from '@shared/types/cacheCleanupIpc'

import { collectFailedRestoreTargets, removeFailedRestoreTarget } from './failedRestore'
import {
  type CacheCleanupIssue,
  type CleanupTarget,
  collectOwnedTargets,
  issue,
  measurePaths,
  removeCleanupTarget,
  resultFromSteps,
  toSizeSnapshot
} from './shared'

function getCleanupPaths() {
  return {
    indexedDbRestore: application.getPath('app.userdata', 'IndexedDB.restore'),
    localStorageRestore: application.getPath('app.userdata', 'Local Storage.restore'),
    dataRestore: application.getPath('app.userdata', 'Data.restore')
  }
}

function collectRestoreTargets(): Promise<{ targets: CleanupTarget[]; issues: CacheCleanupIssue[] }> {
  const paths = getCleanupPaths()
  return collectOwnedTargets([
    { item: 'restore_indexeddb', path: paths.indexedDbRestore, kind: 'directory' },
    { item: 'restore_local_storage', path: paths.localStorageRestore, kind: 'directory' },
    { item: 'restore_data', path: paths.dataRestore, kind: 'directory' }
  ])
}

export async function inspectOrphanedData(): Promise<CacheCleanupSizeSnapshot> {
  const [fileReport, restorePlan, failedRestorePlan] = await Promise.all([
    application.get('FileManager').inspectOrphanFiles({ bypassSafetyThreshold: true }),
    collectRestoreTargets(),
    collectFailedRestoreTargets()
  ])
  const targetMeasurement = await measurePaths(
    [...restorePlan.targets, ...failedRestorePlan.targets].map(({ item, path: targetPath }) => ({
      item,
      path: targetPath
    }))
  )
  const fileIssues: CacheCleanupIssue[] = []
  if (fileReport.outcome !== 'completed' || fileReport.statFailedCount > 0) {
    fileIssues.push(issue('orphan_files', 'inspection_failed'))
  }
  const reclaimableFileBytes = fileReport.outcome === 'completed' ? fileReport.plannedDeleteBytes : 0

  return toSizeSnapshot(
    {
      bytes: reclaimableFileBytes + targetMeasurement.bytes,
      issues: [...fileIssues, ...restorePlan.issues, ...failedRestorePlan.issues, ...targetMeasurement.issues]
    },
    'exact'
  )
}

export async function clearOrphanedData(): Promise<CacheCleanupGroupResult> {
  const [fileReport, restorePlan, failedRestorePlan] = await Promise.all([
    application.get('FileManager').cleanupOrphanFiles({ bypassSafetyThreshold: true }),
    collectRestoreTargets(),
    collectFailedRestoreTargets()
  ])
  const steps = await Promise.all([
    ...restorePlan.targets.map(removeCleanupTarget),
    ...failedRestorePlan.targets.map(removeFailedRestoreTarget)
  ])

  if (fileReport.outcome === 'completed') {
    if (fileReport.actualDeleteCount > 0) steps.push({ state: 'cleared' })
    if (fileReport.statFailedCount > 0) steps.push({ state: 'failed' })
    else if (fileReport.actualDeleteCount === 0) steps.push({ state: 'not_found' })
  } else if (fileReport.outcome === 'partial') {
    if (fileReport.actualDeleteCount > 0) steps.push({ state: 'cleared' })
    steps.push({ state: 'failed' })
  } else if (fileReport.outcome === 'aborted') {
    steps.push({ state: 'skipped' })
  } else {
    steps.push({ state: 'failed' })
  }
  steps.push(
    ...[...restorePlan.issues, ...failedRestorePlan.issues].map(() => ({
      state: 'skipped' as const
    }))
  )
  return resultFromSteps('orphaned_data', steps)
}
