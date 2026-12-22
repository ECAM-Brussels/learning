import type { SavedSequence, SequenceKey, SequenceProgress } from './context'
import local, { readProgress, readSequence } from './context.local'
import {
  fetchSequence as fetchRemoteSequence,
  getProgress as getRemoteProgress,
} from './context.remote'

// Both queries start before either is awaited: the server's preload resolves the remote one and leaves the local one empty,
// and the browser then reads a guest's answers again from their storage, on top of it (`readSequence`).

/** A sequence's saved answers: a signed-in student's from the server, else a guest's from their browser. */
export async function fetchSavedSequence(sequence: SequenceKey): Promise<SavedSequence> {
  const remote = fetchRemoteSequence(sequence)
  const guest = local.fetchSequence(sequence)
  return (await remote) ?? { ...(await guest), ...readSequence(sequence) }
}

/** The grade of each exercise of a sequence, from the same answers as `fetchSavedSequence`. */
export async function fetchSequenceProgress(sequence: SequenceKey): Promise<SequenceProgress> {
  const remote = getRemoteProgress(sequence)
  const guest = local.getProgress(sequence)
  return (await remote) ?? { ...(await guest), ...readProgress(sequence) }
}

/** Starts fetching the answers and progress of a page's sequences, as the router preloads the page. */
export function preloadSequences(url: string, sequenceIds: readonly string[]) {
  for (const sequenceId of sequenceIds) {
    void fetchSavedSequence({ url, sequenceId })
    void fetchSequenceProgress({ url, sequenceId })
  }
}
