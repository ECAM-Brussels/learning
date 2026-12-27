// Generated from _making-change.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { fastEnough } from './_tests'
export const MinCoins = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/recurrence"}
prompt={<>
<p>Write <code>min_coins(coins, amount)</code>, the fewest coins that add up to <code>amount</code>, each value of <code>coins</code> being usable as many times as needed. There is always a coin of 1, so every amount can be given.</p>
<p><strong>Example</strong>: <code>min_coins([1, 3, 4], 6)</code> is 2, for 3 + 3, whereas taking the largest coin first gives 4 + 1 + 1.</p>
</>}
initialCode={`from functools import cache

def min_coins(coins, amount):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `from functools import cache

def min_coins(coins, amount):
    @cache
    def M(a):
        if a == 0:
            return 0
        return 1 + min(M(a - c) for c in coins if c <= a)
    return M(amount)`
return {
[`\`min_coins\` is correct`]: expect.function('min_coins').toBehaveLike($model, [`min_coins([1, 3, 4], 6)`, `min_coins([1, 5, 10, 25], 63)`, `min_coins([1, 7, 10], 14)`, `min_coins([1, 2, 5], 0)`, ]),
[`${fastEnough}`]: expect.function('min_coins').toBehaveLike($model, [`min_coins([1, 5, 6, 9], 150)`, ]),
}
}}
solution={{ code: `def min_coins(coins, amount):
    fewest = [0] + [float("inf")] * amount
    for total in range(1, amount + 1):
        fewest[total] = 1 + min(fewest[total - coin] for coin in coins if coin <= total)
    return fewest[amount]` }}
/>
)
}
export const CoinsUsed = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/parent-pointers"}
prompt={<>
<p><strong>Parent pointers.</strong> Write <code>coins_used(coins, amount)</code>, which returns the list of the coins to give rather than their number. Remember, for each amount, the first coin of a best solution, then give it and continue with what is left.</p>
<p><strong>Example</strong>: <code>coins_used([1, 3, 4], 6)</code> returns <code>[3, 3]</code>.</p>
</>}
initialCode={`from functools import cache

def coins_used(coins, amount):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(coins_used, coins, amount):
    from functools import cache
    @cache
    def best(a):
        if a == 0:
            return 0
        return 1 + min(best(a - c) for c in coins if c <= a)
    used = list(coins_used(coins, amount))
    if not all(c in coins for c in used):
        return f"{used} contains a coin that is not in {coins}"
    if sum(used) != amount:
        return f"the coins {used} add up to {sum(used)}, not {amount}"
    if len(used) != best(amount):
        return f"{used} uses {len(used)} coins, but {best(amount)} are enough"`
return {
[`\`coins_used\` is defined`]: expect.function('coins_used').toExist(),
[`Where greedy fails: 6 with 1, 3 and 4`]: expect.function('coins_used').toPass($checker, [`coins_used([1, 3, 4], 6)`, ]),
[`Where greedy fails: 14 with 1, 7 and 10`]: expect.function('coins_used').toPass($checker, [`coins_used([1, 7, 10], 14)`, ]),
[`A larger amount`]: expect.function('coins_used').toPass($checker, [`coins_used([1, 5, 6, 9], 150)`, ]),
}
}}
solution={{ code: `def coins_used(coins, amount):
    fewest = [0] + [float("inf")] * amount
    first = [0] * (amount + 1)
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total and fewest[total - coin] + 1 < fewest[total]:
                fewest[total] = fewest[total - coin] + 1
                first[total] = coin
    used = []
    while amount > 0:
        used.append(first[amount])
        amount -= first[amount]
    return used` }}
/>
)
}
