import type { Action, Color, Expression, Plan, Point } from './plan'
import { markStart, pronounceMath } from './pronunciation'
import { identifyVideo, locateVideo } from './render'

/**
 * Something a video does: write a formula, show or move an element of the figure…
 * It happens where it's placed: in a sentence, at the word that follows it, or in `v.play`.
 */
export class Step {
  /** Checks that it can happen now, updates what's shown, and gives the actions that show it. */
  constructor(readonly run: () => Action[]) {}
}

/** An element of the figure, shown where it's placed in a sentence, as a step is. */
export class Element extends Step {
  constructor(
    private readonly video: VideoBuilder,
    readonly name: string,
    show: () => Action[],
  ) {
    super(show)
  }

  /** Slides it by `[dx, dy]`. */
  move(by: Point) {
    return new Step(() => {
      const points = this.video.findShown(this.name)
      this.video.place(this.name, shift(points, by))
      return [{ kind: 'move', name: this.name, by }]
    })
  }

  remove() {
    return new Step(() => {
      this.video.findShown(this.name)
      this.video.figure.delete(this.name)
      return [{ kind: 'remove', names: [this.name] }]
    })
  }

  /** A copy, shown by sliding from where the original is by `[dx, dy]`. */
  copy(by: Point): Element {
    const name = this.video.nameElement()
    return new Element(this.video, name, () => {
      this.video.place(name, shift(this.video.findShown(this.name), by))
      return [{ kind: 'copy', name: this.name, as: name, by }]
    })
  }
}

/** A part of a sentence that the voice says otherwise than the captions show it. */
class Said {
  constructor(
    readonly shown: string,
    readonly said: string,
  ) {}
}

/** A part of a sentence: steps happen at the word that follows them, all those of an array together. */
type Part = Step | Said | readonly Part[]

const shift = (points: Point[], [dx, dy]: Point) => points.map(([x, y]): Point => [x + dx, y + dy])

// Private characters that stand for a sentence's steps, then for its said parts, while it's read.
const saidStart = 0xe800
const marks = String.raw`\u{E000}-\u{E7FF}`
const saids = String.raw`\u{E800}-\u{EFFF}`
const beforeWord = new RegExp(String.raw`(\s*)([${marks}]+)\s*(?=[\p{L}\p{N}${saids}])`, 'gu')
const beforeRest = new RegExp(String.raw`\s*([${marks}]+)\s*(?![\p{L}\p{N}${saids}])`, 'gu')

/**
 * Steps take the place of the spaces around them: « Voici ${s} un carré » is « Voici un carré »,
 * and the step happens at « un »; one at the end of a sentence happens once it's said.
 */
const tidySpaces = (sentence: string) =>
  sentence
    .replace(beforeWord, (_, spaces: string, steps: string) => (spaces ? ' ' : '') + steps)
    .replace(beforeRest, '$1')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim()

/** French typography in captions: a no-break space before two-part punctuation. */
const typeset = (text: string) => text.replace(/ ([?!;])/g, ' $1').replace(/ :/g, ' :')

export class VideoBuilder {
  readonly plan: Plan = { steps: [] }
  readonly figure = new Map<string, Point[]>()
  private shown: Expression | undefined
  private names = 0
  private readonly extent = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }

  /** @internal */
  nameElement() {
    return `e${++this.names}`
  }

  /** @internal */
  findShown(name: string) {
    const points = this.figure.get(name)
    if (!points) throw new Error(`The element ${name} isn't shown: show it first`)
    return points
  }

  /** @internal */
  place(name: string, points: Point[]) {
    this.figure.set(name, points)
    for (const [x, y] of points) {
      this.extent.x0 = Math.min(this.extent.x0, x)
      this.extent.y0 = Math.min(this.extent.y0, y)
      this.extent.x1 = Math.max(this.extent.x1, x)
      this.extent.y1 = Math.max(this.extent.y1, y)
    }
  }

  private showElement(name: string, points: Point[], action: Action) {
    if (this.figure.has(name)) throw new Error(`The element ${name} is shown already`)
    this.place(name, points)
    return [action]
  }

  private requireFormula(verb: string) {
    if (!this.shown) throw new Error(`There is no formula to ${verb}: write one first`)
    return this.shown
  }

  /** Says a sentence, whose steps happen at the words they stand before. */
  say(strings: TemplateStringsArray, ...parts: Part[]) {
    const cues: Step[][] = []
    const said: string[] = []
    let text = ''
    let speech = ''
    for (const [index, string] of strings.entries()) {
      text += string
      speech += string
      if (index >= parts.length) break
      const part = parts[index]!
      if (part instanceof Said) {
        text += part.shown
        speech += String.fromCodePoint(saidStart + said.length)
        said.push(part.said)
      } else {
        const placeholder = String.fromCodePoint(markStart + cues.length)
        text += placeholder
        speech += placeholder
        cues.push(flattenSteps(part))
      }
    }
    text = typeset(tidySpaces(text).replace(new RegExp(`[${marks}]`, 'gu'), ''))
    speech = pronounceMath(tidySpaces(speech)).replace(
      new RegExp(`[${saids}]`, 'gu'),
      (character) => said[character.codePointAt(0)! - saidStart]!,
    )
    // The steps by where they happen: those at the same word happen together.
    const timed = new Map<number, Action[]>()
    let spoken = ''
    for (const character of speech) {
      const cue = character.codePointAt(0)! - markStart
      if (cue < 0 || cue >= cues.length) {
        spoken += character
        continue
      }
      const actions = cues[cue]!.flatMap((step) => step.run())
      timed.set(spoken.length, [...(timed.get(spoken.length) ?? []), ...actions])
    }
    if (!spoken.trim()) throw new Error('A sentence needs words')
    const steps = this.plan.steps
    steps.push({
      kind: 'say',
      text,
      speech: spoken,
      cues: [...timed].map(([at, actions]) => ({ at, actions })),
    })
  }

  /** Plays steps together, without a word. */
  play(...parts: (Step | readonly Step[])[]) {
    this.plan.steps.push({
      kind: 'play',
      actions: flattenSteps(parts).flatMap((step) => step.run()),
    })
  }

  wait(seconds: number) {
    this.plan.steps.push({ kind: 'wait', seconds })
  }

  /** A part of a sentence that the voice says otherwise than the captions show it: `said("f'(x)", 'f prime de x')`. */
  said(shown: string, said: string) {
    return new Said(shown, said)
  }

  /** Writes a formula, in LaTeX, in place of the one shown. */
  write(tex: string) {
    return new Step(() => {
      const expression: Expression = { kind: 'write', tex, isolate: [] }
      this.shown = expression
      return [expression]
    })
  }

  /** Turns the formula shown into another. */
  transform(tex: string) {
    return new Step(() => {
      this.requireFormula('transform')
      const expression: Expression = { kind: 'transform', tex, isolate: [] }
      this.shown = expression
      return [expression]
    })
  }

  /** Colours a part of the formula shown, written exactly as in it. */
  highlight(tex: string) {
    return new Step(() => {
      const shown = this.requireFormula('highlight')
      if (!shown.tex.includes(tex))
        throw new Error(`${tex} isn't part of the formula shown, ${shown.tex}`)
      if (!shown.isolate.includes(tex)) shown.isolate.push(tex)
      return [{ kind: 'highlight', tex }]
    })
  }

  /** Frames the formula shown, for a result. */
  box() {
    return new Step(() => {
      this.requireFormula('box')
      return [{ kind: 'box' }]
    })
  }

  /** A reminder, framed below the formula. */
  note(tex: string) {
    return new Step(() => [{ kind: 'note', tex }])
  }

  /** Clears the screen, but the title. */
  clear() {
    return new Step(() => {
      this.shown = undefined
      this.figure.clear()
      return [{ kind: 'clear' }]
    })
  }

  /** A polygon, by its vertices, filled if it has a colour. */
  polygon(points: Point[], color?: Color) {
    if (points.length < 3) throw new Error('A polygon needs at least three points')
    const name = this.nameElement()
    return new Element(this, name, () =>
      this.showElement(name, points, { kind: 'polygon', name, points, ...(color && { color }) }),
    )
  }

  segment(from: Point, to: Point, color?: Color) {
    const name = this.nameElement()
    const points = [from, to]
    return new Element(this, name, () =>
      this.showElement(name, points, { kind: 'segment', name, points, ...(color && { color }) }),
    )
  }

  /** A formula at a point of the figure. */
  label(tex: string, at: Point) {
    const name = this.nameElement()
    return new Element(this, name, () =>
      this.showElement(name, [at], { kind: 'label', name, tex, at }),
    )
  }

  /**
   * Cuts a side from `from` to `to` into parts of the given lengths, as `[label, length]`:
   * a tick where two parts meet, and each part's label on the right of the way from `from` to `to`,
   * outside a polygon whose vertices go anticlockwise.
   */
  measure(from: Point, to: Point, parts: [label: string, length: number][], distance = 0.45) {
    const total = parts.reduce((sum, [, length]) => sum + length, 0)
    const [dx, dy] = [(to[0] - from[0]) / total, (to[1] - from[1]) / total]
    const unit = Math.hypot(dx, dy)
    const [nx, ny] = [dy / unit, -dx / unit]
    const along = (t: number): Point => [from[0] + dx * t, from[1] + dy * t]
    const elements: Element[] = []
    let start = 0
    for (const [index, [label, length]] of parts.entries()) {
      const [x, y] = along(start + length / 2)
      elements.push(this.label(label, [x + nx * distance, y + ny * distance]))
      start += length
      if (index < parts.length - 1) {
        const [tx, ty] = along(start)
        elements.push(
          this.segment([tx - nx * 0.15, ty - ny * 0.15], [tx + nx * 0.15, ty + ny * 0.15]),
        )
      }
    }
    return elements
  }

  /** @internal */
  finish() {
    if (!this.plan.steps.some((step) => step.kind === 'say'))
      throw new Error('The video says nothing')
    const { x0, y0, x1, y1 } = this.extent
    if (x0 <= x1) this.plan.figure = [x0, y0, x1, y1]
    return this.plan
  }
}

function flattenSteps(part: Part | readonly Part[]): Step[] {
  if (part instanceof Step) return [part]
  if (part instanceof Said) throw new Error('A said part belongs in a sentence, between its words')
  return part.flatMap(flattenSteps)
}

/**
 * A narrated video, the default export of a `_name.video.ts` file beside its page:
 * `build` says its sentences and places its steps, in order, with `v`.
 * The page imports it and shows it with `<Video video={…} />`.
 */
export function video(title: string, build: (v: VideoBuilder) => void) {
  const builder = new VideoBuilder()
  if (title) builder.plan.title = title
  build(builder)
  const plan = builder.finish()
  const id = identifyVideo(plan)
  return { ...locateVideo(id), id, plan }
}
