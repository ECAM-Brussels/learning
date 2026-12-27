// Generated from _small-web.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { SLIDES_T, SMALL_T, SmallWeb } from './_small-web'
export const TransitionMatrix = () => {
return (
<PythonCode
skill={"algorithms/graphs/pagerank"}
prompt={<>
<SmallWeb />
<p>Write the transition matrix <code>T</code> of this web as a list of lists. Python counts from 0: <code>T[0][1]</code> is the probability that the monkey goes from page 2 to page 1.</p>
</>}
initialCode={`T = [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
]`}
tests={(expect, code = expect.code) => {
return {
[`Each column sums to 1`]: expect.with(`[sum(row[j] for row in T) for j in range(5)]`).toEqual(`[1, 1, 1, 1, 1]`, { error: 1e-9 }),
[`\`T\` is the transition matrix`]: expect.with(`T`).toEqual(`[
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0],
    [0, 1/2, 0, 0, 0],
    [0, 0, 1/2, 0, 0],
    [0, 1/2, 1/2, 1, 0],
]`, { error: 1e-9 }),
}
}}
solution={{ code: `links = {1: [2], 2: [3, 5], 3: [4, 5], 4: [5], 5: [1]}
T = [[0] * 5 for _ in range(5)]
for page, targets in links.items():
    for target in targets:
        T[target - 1][page - 1] = 1 / len(targets)` }}
/>
)
}
export const ThreeClicks = () => {
return (
<PythonCode
skill={"algorithms/graphs/pagerank"}
prompt={<>
<p>Write <code>step(T, p)</code>, which returns the list {$tex`T \vec p`}, with loops: the probabilities after one more click. Then, starting from {$tex`\vec p_0 = \begin{pmatrix} 1/5 \\ 1/5 \\ 1/5 \\ 1/5 \\ 1/5 \end{pmatrix}`}, print {$tex`\vec p_3`}.</p>
</>}
initialCode={`T = [
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0],
    [0, 1/2, 0, 0, 0],
    [0, 0, 1/2, 0, 0],
    [0, 1/2, 1/2, 1, 0],
]

def step(T, p):
    pass

p = [1/5] * 5`}
tests={(expect, code = expect.code) => {
const $model = `def step(T, p):
    return [sum(T[i][j] * p[j] for j in range(len(p))) for i in range(len(T))]`
return {
[`\`step\` multiplies \`T\` by \`p\``]: expect.function('step').toBehaveLike($model, [[SLIDES_T, [1, 0, 0, 0]], [SLIDES_T, [0.25, 0.25, 0.25, 0.25]], ], { error: 1e-9 }),
[`p₃ is printed`]: expect.output().toEqualThatOf(`def step(T, p):
    return [sum(T[i][j] * p[j] for j in range(len(p))) for i in range(len(T))]
T = [
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0],
    [0, 1/2, 0, 0, 0],
    [0, 0, 1/2, 0, 0],
    [0, 1/2, 1/2, 1, 0],
]
p = [1/5] * 5
for _ in range(3):
    p = step(T, p)
p`, { error: 1e-9 }),
}
}}
solution={{ code: `links = {1: [2], 2: [3, 5], 3: [4, 5], 4: [5], 5: [1]}
T = [[0] * 5 for _ in range(5)]
for page, targets in links.items():
    for target in targets:
        T[target - 1][page - 1] = 1 / len(targets)

def step(T, p):
    return [sum(T[i][j] * p[j] for j in range(len(p))) for i in range(len(T))]

p = [1/5] * 5
for _ in range(3):
    p = step(T, p)
print(p)` }}
/>
)
}
export const FiftyClicks = () => {
return (
<PythonCode
skill={"algorithms/graphs/pagerank"}
math={true}
prompt={<>
<p>NumPy does the same in one line: with <code>T = np.array(T)</code> and <code>p = np.array(p)</code>, <code>T @ p</code> is the product {$tex`T \vec p`}. Print {$tex`\vec p_{50}`}, starting from {$tex`\vec p_0`} as before.</p>
</>}
initialCode={`import numpy as np

T = [
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0],
    [0, 1/2, 0, 0, 0],
    [0, 0, 1/2, 0, 0],
    [0, 1/2, 1/2, 1, 0],
]

p = [1/5] * 5`}
tests={(expect, code = expect.code) => {
return {
[`NumPy is imported`]: code.toImport(`numpy`),
[`p₅₀ is printed`]: expect.output().toEqualThatOf(`import numpy as np
T = [
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0],
    [0, 1/2, 0, 0, 0],
    [0, 0, 1/2, 0, 0],
    [0, 1/2, 1/2, 1, 0],
]
T = np.array(T)
p = np.full(5, 1/5)
for _ in range(50):
    p = T @ p
p`, { error: 1e-9 }),
}
}}
solution={{ code: `import numpy as np

links = {1: [2], 2: [3, 5], 3: [4, 5], 4: [5], 5: [1]}
T = [[0] * 5 for _ in range(5)]
for page, targets in links.items():
    for target in targets:
        T[target - 1][page - 1] = 1 / len(targets)

T = np.array(T)
p = np.array([1/5] * 5)
for _ in range(50):
    p = T @ p
print(p)` }}
/>
)
}
export const Pagerank = () => {
return (
<PythonCode
skill={"algorithms/graphs/pagerank"}
math={true}
prompt={<>
<p>Write <code>pagerank(T)</code>, which starts from equal probabilities and multiplies by <code>T</code> until the probabilities change by less than {$tex`10^{-12}`} in all, the sum of the changes, then returns them. <code>T</code> is a list of lists: turn it into an array first.</p>
</>}
initialCode={`import numpy as np

def pagerank(T):
    pass

T = [
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0],
    [0, 1/2, 0, 0, 0],
    [0, 0, 1/2, 0, 0],
    [0, 1/2, 1/2, 1, 0],
]
print(pagerank(T))`}
tests={(expect, code = expect.code) => {
const $model = `import numpy as np

def pagerank(T):
    T = np.array(T, dtype=float)
    p = np.full(len(T), 1 / len(T))
    while True:
        new = T @ p
        if np.abs(new - p).sum() < 1e-12:
            return new
        p = new`
return {
[`The small web`]: expect.function('pagerank').toBehaveLike($model, [[SMALL_T], ], { error: 1e-9 }),
[`The web of the slides`]: expect.function('pagerank').toBehaveLike($model, [[SLIDES_T], ], { error: 1e-9 }),
}
}}
solution={{ code: `import numpy as np

def pagerank(T):
    T = np.array(T, dtype=float)
    p = np.full(len(T), 1 / len(T))
    while True:
        following = T @ p
        if np.sum(np.abs(following - p)) < 1e-12:
            return following
        p = following` }}
/>
)
}
