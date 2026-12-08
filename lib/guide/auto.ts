import type { StepView } from './types'

/** Actions already tried, by key, with the time of the attempt; 0 means stopped by the user. */
export type Done = Record<string, number>

/** How long an attempt may take to show an effect before the user is asked. */
const GRACE_MS = 10_000

/** True while the guide, not the user, is expected to act on this step. */
export function isActing(auto: StepView['auto'], done: Done, enabled: boolean, accepted: boolean) {
  if (!enabled || !auto) return false
  if (auto.needsTerms && !accepted) return false
  if (auto.after && !(auto.after in done)) return false
  const triedAt = done[auto.key]
  return triedAt === undefined || Date.now() - triedAt < GRACE_MS
}
