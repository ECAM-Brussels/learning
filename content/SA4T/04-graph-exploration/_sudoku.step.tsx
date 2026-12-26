// Generated from _sudoku.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { EMPTY, NO_SOLUTION, PUZZLE } from './_sudoku'
export const Allowed = () => {
return (
<PythonCode
skill={"algorithms/graphs/dfs"}
prompt={<>
<p>A grid is a list of 9 rows, each a list of 9 digits, 0 for an empty cell. Write <code>allowed(grid, r, c, d)</code>, which tells whether the digit <code>d</code> can go in the empty cell of row <code>r</code> and column <code>c</code>: it is neither in the row, nor in the column, nor in the 3 × 3 box of the cell.</p>
<p><strong>Example</strong>: with the grid of the slides, <code>allowed(grid, 0, 2, 1)</code> is <code>True</code>, and <code>allowed(grid, 0, 2, 9)</code> is <code>False</code>, since 9 is in the box.</p>
</>}
initialCode={`def allowed(grid, r, c, d):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def allowed(grid, r, c, d):
    if d in grid[r] or d in [grid[i][c] for i in range(9)]:
        return False
    r0, c0 = r - r % 3, c - c % 3
    return all(grid[i][j] != d for i in range(r0, r0 + 3) for j in range(c0, c0 + 3))`
return {
[`The examples`]: expect.function('allowed').toBehaveLike($model, [[PUZZLE, 0, 2, 1], [PUZZLE, 0, 2, 9], ]),
[`Already in the row`]: expect.function('allowed').toBehaveLike($model, [[PUZZLE, 4, 1, 3], ]),
[`Already in the column`]: expect.function('allowed').toBehaveLike($model, [[PUZZLE, 8, 0, 4], ]),
[`Already in the box`]: expect.function('allowed').toBehaveLike($model, [[PUZZLE, 7, 7, 2], ]),
[`Allowed elsewhere`]: expect.function('allowed').toBehaveLike($model, [[PUZZLE, 8, 0, 1], [PUZZLE, 4, 4, 5], [PUZZLE, 2, 0, 1], ]),
}
}}
solution={{ code: `def allowed(grid, r, c, d):
    box_r, box_c = r - r % 3, c - c % 3
    box = [grid[i][j] for i in range(box_r, box_r + 3) for j in range(box_c, box_c + 3)]
    column = [row[c] for row in grid]
    return d not in grid[r] and d not in column and d not in box` }}
/>
)
}
export const Solve = () => {
return (
<PythonCode
skill={"algorithms/graphs/dfs"}
prompt={<>
<p>Write <code>solve(grid)</code>, which fills <code>grid</code> by DFS and returns <code>True</code>, or returns <code>False</code> if it has no solution. Find the first empty cell, try each allowed digit there and solve the rest; if no digit leads to a solution, empty the cell again and return <code>False</code>.</p>
<p><strong>Example</strong>: <code>solve(grid)</code> fills the grid of the slides, whose first row becomes <code>[5, 3, 4, 6, 7, 8, 9, 1, 2]</code>.</p>
</>}
initialCode={`def allowed(grid, r, c, d):
    pass

def solve(grid):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(solve, grid):
    given = [row[:] for row in grid]
    result = solve(grid)
    if result is not True:
        return f"solve returns {result!r} rather than True"
    for r in range(9):
        for c in range(9):
            if given[r][c] and grid[r][c] != given[r][c]:
                return f"the given digit at row {r}, column {c} has changed"
    boxes = [[grid[r][c] for r in range(r0, r0 + 3) for c in range(c0, c0 + 3)]
             for r0 in (0, 3, 6) for c0 in (0, 3, 6)]
    for group in grid + [list(column) for column in zip(*grid)] + boxes:
        if sorted(group) != list(range(1, 10)):
            return f"the grid is not solved: {grid}"`
return {
[`\`solve\` calls itself`]: code.toCall(`solve`),
[`The grid of the slides`]: expect.function('solve').toPass($checker, [[PUZZLE], ]),
[`An empty grid`]: expect.function('solve').toPass($checker, [[EMPTY], ]),
[`A grid with no solution`]: expect.function('solve').toPass(`def check(solve, grid):
    result = solve(grid)
    return None if result is False else f"solve returns {result!r} rather than False"`, [[NO_SOLUTION], ]),
}
}}
solution={{ code: `def allowed(grid, r, c, d):
    box_r, box_c = r - r % 3, c - c % 3
    box = [grid[i][j] for i in range(box_r, box_r + 3) for j in range(box_c, box_c + 3)]
    column = [row[c] for row in grid]
    return d not in grid[r] and d not in column and d not in box

def solve(grid):
    for r in range(9):
        for c in range(9):
            if grid[r][c] == 0:
                for d in range(1, 10):
                    if allowed(grid, r, c, d):
                        grid[r][c] = d
                        if solve(grid):
                            return True
                grid[r][c] = 0
                return False
    return True` }}
/>
)
}
