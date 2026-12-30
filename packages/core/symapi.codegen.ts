/**
 * Makes the recursive schemas of SymAPI's generated types valid TypeScript.
 * openapi-typescript writes MathJSON as a member of `components['schemas']` that refers to itself,
 * `'MathJSON-Output': string | … | components['schemas']['MathJSON-Output'][]`, which TypeScript
 * rejects as circular and reads as `any`. SymAPI's MathJSON is Compute Engine's, which validates
 * it at runtime: it takes Compute Engine's type. Any other such schema becomes a recursive alias.
 */
const file = new URL('./src/expr/symapi.d.ts', import.meta.url)
// openapi-typescript writes double quotes, which prettier only turns into single ones afterwards.
let source = (await Bun.file(file).text()).replace(/"([^"\n]*)"/g, "'$1'")
const aliases: string[] = []
source = source
  .split('\n')
  .map((line) => {
    const property = [...line.matchAll(/'([\w-]+)':[ \t]*/g)].find((match) =>
      line.includes(`components['schemas']['${match[1]}']`, match.index + match[0].length),
    )
    if (!property) return line
    const [declared, name] = property as unknown as [string, string]
    const type = line.slice(property.index + declared.length)
    const before = line.slice(0, property.index)
    if (name.startsWith('MathJSON'))
      return `${before}'${name}': import('@cortex-js/compute-engine').MathJsonExpression`
    const alias = name.replace(/\W/g, '')
    aliases.push(`type ${alias} = ${type.replaceAll(`components['schemas']['${name}']`, alias)}`)
    return `${before}'${name}': ${alias}`
  })
  .join('\n')
await Bun.write(file, aliases.length ? `${source}\n${aliases.join('\n')}\n` : source)
