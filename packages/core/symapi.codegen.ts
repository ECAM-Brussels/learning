/**
 * Makes the recursive schemas of SymAPI's generated types valid TypeScript.
 * openapi-typescript writes MathJSON as a member of `components['schemas']` that refers to itself,
 * `'MathJSON-Output': string | … | components['schemas']['MathJSON-Output'][]`, which TypeScript
 * rejects as circular and reads as `any`. SymAPI's MathJSON is Compute Engine's, which validates
 * it at runtime: it takes Compute Engine's type. Any other such schema becomes a recursive alias.
 */
const file = new URL('./src/symapi.d.ts', import.meta.url)
// openapi-typescript writes double quotes, which prettier only turns into single ones afterwards.
let source = (await Bun.file(file).text()).replace(/"([^"\n]*)"/g, "'$1'")
const aliases: string[] = []
source = source.replace(
  /'([\w-]+)':\s*\n?\s*([^\n]*components\['schemas'\]\['\1'\][^\n]*)/g,
  (_, name: string, type: string) => {
    if (name.startsWith('MathJSON'))
      return `'${name}': import('@cortex-js/compute-engine').MathJsonExpression`
    const alias = name.replace(/\W/g, '')
    aliases.push(`type ${alias} = ${type.replaceAll(`components['schemas']['${name}']`, alias)}`)
    return `'${name}': ${alias}`
  },
)
await Bun.write(file, aliases.length ? `${source}\n${aliases.join('\n')}\n` : source)
