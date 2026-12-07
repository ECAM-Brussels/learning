import { createRandom, type Random } from '@learning/core'

/**
 * `generate` and `render` for a skill whose question is drawn from a seed, the only parameter saved:
 * a bank's parameters are flat values, and these questions are graphs, lists and tables.
 * The question is drawn only from the `random` made from the seed, so `render` stays pure.
 */
export function seeded<D, R>(generate: (random: Random) => D, render: (data: D) => R) {
  return {
    generate: (random: Random) => ({ seed: random.int(0, 2 ** 31) }),
    render: (params: { seed: number }) => render(generate(createRandom(params.seed))),
  }
}
