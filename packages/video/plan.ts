/** What the renderer (`renderer/narrated/scene.py`) plays, step by step, as JSON. */

export type Point = [number, number]

export type Color = 'blue' | 'green' | 'red' | 'yellow' | 'orange' | 'purple' | 'teal' | 'grey'

/** A formula the video writes, then changes: `isolate` lists the parts that are highlighted while it's shown. */
export type Expression = { kind: 'write' | 'transform'; tex: string; isolate: string[] }

/** Figures name their elements, so that later actions find them. */
export type Action =
  | Expression
  | { kind: 'highlight' | 'note'; tex: string }
  | { kind: 'box' | 'clear' }
  | { kind: 'polygon' | 'segment'; name: string; points: Point[]; color?: Color }
  | { kind: 'label'; name: string; tex: string; at: Point }
  | { kind: 'move'; name: string; by: Point }
  | { kind: 'copy'; name: string; as: string; by: Point }
  | { kind: 'remove'; names: string[] }

/** Actions that start together at a word of the narration: `at` is that word's offset in the speech. */
type Cue = { at: number; actions: Action[] }

/** A sentence: `text` for the captions, `speech` for the voice, where the cues' offsets are. */
type Sentence = { kind: 'say'; text: string; speech: string; cues: Cue[] }

/**
 * The steps of a video, played in order: actions played together, sentences, and pauses.
 * `figure` is the part of the plane that the figure's elements ever take, `[x0, y0, x1, y1]`.
 */
export type Plan = {
  title?: string
  figure?: [number, number, number, number]
  steps: (Sentence | { kind: 'play'; actions: Action[] } | { kind: 'wait'; seconds: number })[]
}
