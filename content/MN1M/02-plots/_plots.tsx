import type { CodeChecks } from '@learning/exercises/python/mistakes'

export const axesMistakes = (code: CodeChecks) => ({
  'Tracer les axes, c’est tracer les droites `y = 0` et `x = 0`\u00a0: `plt.axhline(0)` et `plt.axvline(0)`.':
    code.not.toMatch(/\bax[hv]line\s*\(\s*0\s*[,)]/),
})
