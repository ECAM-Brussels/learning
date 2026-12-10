import { schemas, tex, type Expression } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'

export type Side = 'a' | 'b' | 'c'
export type Sides = { a?: Expression<'output'>; b?: Expression<'output'>; c?: Expression<'output'> }

/** The sides of a triangle ABC right-angled at C, named as their opposite vertex: `c` is the hypotenuse. */
export const names = { a: 'BC', b: 'AC', c: 'AB' } as const

/** Two of the three sides, as the data of a step: each in LaTeX, a number or an expression. */
export const sideEntries = {
  /** The side `BC`, opposite `A`. */
  a: v.optional(schemas.expr),
  /** The side `AC`, opposite `B`. */
  b: v.optional(schemas.expr),
  /** The hypotenuse `AB`, opposite the right angle. */
  c: v.optional(schemas.expr),
}

/** The side left out, when exactly one is. */
export function missingSide(sides: Sides): Side | undefined {
  const missing = (['a', 'b', 'c'] as const).filter((side) => sides[side] === undefined)
  return missing.length === 1 ? missing[0] : undefined
}

/** The known sides, to substitute in a relation between `a`, `b` and `c`. */
export function known(sides: Sides) {
  const values: Partial<Record<Side, Expression<'output'>>> = {}
  for (const side of ['a', 'b', 'c'] as const) if (sides[side]) values[side] = sides[side]
  return values
}

/** A label centred on a point of a figure, in KaTeX: SVG text can't hold LaTeX. */
export function Label(props: { x: number; y: number; children: string | Expression<'output'> }) {
  return (
    <foreignObject overflow="visible" x={props.x - 40} y={props.y - 12} width={80} height={24}>
      <div class="flex h-full items-center justify-center text-sm leading-none whitespace-nowrap">
        {tex`${props.children}`}
      </div>
    </foreignObject>
  )
}

/**
 * The triangle ABC right-angled at C, its known sides labelled with their lengths,
 * and what is asked marked with `?`: a side, or the angle at `A` or `B`.
 * It only illustrates: its proportions aren't those of the lengths.
 */
export function RightTriangleFigure(props: Sides & { ask: Side | 'A' | 'B' }) {
  const length = (side: Side) => props[side] ?? (props.ask === side ? '?' : undefined)
  return (
    <svg
      viewBox="0 0 300 200"
      class="mx-auto my-2 w-72"
      role="img"
      aria-label="Triangle ABC rectangle en C"
    >
      <path d="M50 160 L250 160 L50 40 Z" fill="#eff6ff" stroke="currentColor" stroke-width="1.5" />
      <path d="M50 146 L64 146 L64 160" fill="none" stroke="currentColor" />
      <Show when={props.ask === 'A'}>
        <path d="M50 62 A22 22 0 0 0 68.9 51.3" fill="none" stroke="currentColor" />
        <Label x={66} y={74}>
          ?
        </Label>
      </Show>
      <Show when={props.ask === 'B'}>
        <path d="M220 160 A30 30 0 0 1 224.3 144.6" fill="none" stroke="currentColor" />
        <Label x={202} y={148}>
          ?
        </Label>
      </Show>
      <Label x={36} y={30}>
        A
      </Label>
      <Label x={264} y={170}>
        B
      </Label>
      <Label x={36} y={172}>
        C
      </Label>
      <Show when={length('a')}>
        {(label) => (
          <Label x={150} y={180}>
            {label()}
          </Label>
        )}
      </Show>
      <Show when={length('b')}>
        {(label) => (
          <Label x={20} y={100}>
            {label()}
          </Label>
        )}
      </Show>
      <Show when={length('c')}>
        {(label) => (
          <Label x={165} y={84}>
            {label()}
          </Label>
        )}
      </Show>
    </svg>
  )
}
