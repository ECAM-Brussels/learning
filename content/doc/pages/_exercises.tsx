import { tex } from '@learning/core'
import { MdxCode } from '@learning/playground/MdxCode'

const squash = (text: string) => text.replaceAll(/\s+/g, '')

export const DiscriminantBox = () => (
  <MdxCode
    id="encadre-discriminant"
    prompt={
      <p>
        Écrivez la définition du discriminant d’un polynôme {tex`ax^2 + bx + c`} dans un encadré
        intitulé « Discriminant », puis une remarque qui dit quand il a deux racines.
      </p>
    }
    initialCode={'## Le discriminant\n\n'}
    checks={{
      'Un encadré de définition': (page) => page.boxes('definition').length === 1,
      'Intitulé « Discriminant »': (page) => {
        const title = page.boxes('definition')[0]?.title
        return {
          passed: title === 'Discriminant',
          message: title
            ? `Son intitulé est « ${title} ».`
            : 'Il n’a pas d’intitulé, entre crochets.',
        }
      },
      'Il donne la formule `b^2 - 4ac`': (page) => squash(page.source).includes('b^2-4ac'),
      'Une remarque, après la définition': (page) => {
        const boxes = page.boxes().map((box) => box.type)
        return boxes.indexOf('remark') > boxes.indexOf('definition')
      },
    }}
  />
)

export const LogarithmSection = () => (
  <MdxCode
    id="section-logarithme"
    prompt={
      <p>
        Écrivez une section «{'\u00a0'}La dérivée du logarithme{'\u00a0'}» qui donne la dérivée de{' '}
        {tex`\ln x`}, {tex`\frac{1}{x}`}, puis demande{'\u00a0'}: «{'\u00a0'}Que vaut la dérivée de{' '}
        {tex`\ln(2x)`}
        {'\u202f'}?{'\u00a0'}»
      </p>
    }
    initialCode=""
    checks={{
      'Une section « La dérivée du logarithme »': (page) =>
        page.headings(2).includes('La dérivée du logarithme'),
      'La fraction écrite avec `tex`': (page) => {
        const braced = /\$[^$\n]*\{[^$\n]*\$/.test(page.source)
        return {
          passed: !braced && squash(page.source).includes(String.raw`\frac{1}{x}`),
          message: braced
            ? 'Une formule entre dollars contient des accolades\u00a0: écrivez-la avec tex.'
            : undefined,
        }
      },
      'Une espace fine insécable avant le point d’interrogation': (page) => ({
        passed: page.source.includes('\u202f?'),
        message: page.source.includes(' ?')
          ? 'L’espace avant «\u00a0?\u00a0» est une espace ordinaire\u00a0: l’ampoule de l’éditeur la corrige.'
          : undefined,
      }),
    }}
  />
)
