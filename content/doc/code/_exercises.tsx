import { JavaScriptCode } from '@learning/exercises/javascript/Code'
import { dedent } from 'es-toolkit/string'

export const Largest = () => (
  <JavaScriptCode
    id="demo-js-plus-grand"
    prompt={
      <p>
        Définissez une fonction <code>plusGrand(t)</code> qui renvoie le plus grand nombre du
        tableau <code>t</code>, sans <code>Math.max</code>.
      </p>
    }
    initialCode={dedent /* javascript */ `
      function plusGrand(t) {
      }
    `}
    tests={(expect) => ({
      '`plusGrand` donne le plus grand nombre': expect
        .function('plusGrand')
        .toBehaveLike('const plusGrand = (t) => t.reduce((a, b) => (a > b ? a : b))', [
          [[3, 9, 4]],
          [[-5, -2, -8]],
          [[7]],
        ]),
      'Sans `Math.max`': expect.code.not.toCall('Math.max'),
    })}
  />
)

export const Fruits = () => (
  <JavaScriptCode
    id="demo-js-fruits"
    html={'<ul id="fruits"></ul>'}
    prompt={
      <p>
        Ajoutez à la liste <code>#fruits</code> un élément <code>li</code> pour chaque fruit du
        tableau.
      </p>
    }
    initialCode={dedent /* javascript */ `
      const fruits = ['pomme', 'poire', 'kiwi']
      const liste = document.querySelector('#fruits')
    `}
    tests={(expect) => ({
      'La liste a trois éléments': expect.dom('#fruits > li').toHaveCount(3),
      'Le premier est la pomme': expect.dom('#fruits > li:first-child').toHaveText('pomme'),
    })}
  />
)

export const Counter = () => (
  <JavaScriptCode
    id="demo-js-compteur"
    framework="solid"
    layout="side"
    prompt={
      <p>
        Écrivez un composant <code>App</code>
        {'\u00a0'}: un bouton qui affiche le nombre de ses clics.
      </p>
    }
    initialCode={dedent /* jsx */ `
      import { createSignal } from 'solid-js'

      function App() {
        return <button>0</button>
      }
    `}
    tests={(expect) => ({
      'Le bouton affiche 0': expect.dom('button').toHaveText('0'),
      'Deux clics donnent 2': expect.click('button').click('button').dom('button').toHaveText('2'),
    })}
  />
)
