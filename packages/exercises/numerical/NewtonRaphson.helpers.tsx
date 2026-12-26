import { dedent } from 'es-toolkit/string'

/**
 * The model answer, `n` iterations of `step`, which is right when it is `x - f(x) / f'(x)`;
 * `unrolled`, each written out, as a student who miscounts them does.
 */
export const iterate = (
  f: string,
  x0: number,
  n: number,
  { step = 'x - f(x) / f(x + epsilon).dual', unrolled = false } = {},
) => {
  const loop = unrolled
    ? Array.from({ length: n }, () => `x = ${step}`).join('\n')
    : dedent /* python */ `
        for _ in range(${n}):
            x = ${step}
      `
  return dedent /* python */ `
    import numpy as np

    def f(x):
        return ${f}

    x0 = ${x0}
    x = x0
    ${loop}

    x
  `
}
