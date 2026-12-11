import { JavaScriptCode } from '@learning/exercises/javascript/Code'
import { dedent } from 'es-toolkit/string'

export const Square = () => (
  <JavaScriptCode
    id="demo-js-carre"
    prompt={
      <p>
        Définissez une fonction <code>carre</code> qui renvoie le carré d'un nombre.
      </p>
    }
    initialCode={dedent /* javascript */ `
      function carre(x) {
      }
    `}
    tests={(expect) => ({
      'carre est correcte': expect
        .function('carre')
        .toBehaveLike('const carre = (x) => x * x', [[3], [-2], [0.5]]),
      "Pas d'appel à Math.pow": expect.code.not.toCall('Math.pow'),
    })}
  />
)

export const Greeting = () => (
  <JavaScriptCode
    id="demo-js-bonjour"
    prompt={
      <p>
        Écrivez un programme qui demande un nom avec <code>prompt</code>, puis affiche{' '}
        <code>Bonjour</code> suivi de ce nom avec <code>console.log</code>.
      </p>
    }
    initialCode={'const nom = prompt("Votre nom ?")\n'}
    tests={(expect) => ({
      'Bonjour Alice': expect.withInput('Alice').toShow('Bonjour Alice'),
      'Bonjour Bob': expect.withInput('Bob').toShow('Bonjour Bob'),
    })}
  />
)

export const List = () => (
  <JavaScriptCode
    id="demo-js-liste"
    lang="typescript"
    html={'<ul id="fruits"></ul>'}
    prompt={
      <p>
        Ajoutez à la liste <code>#fruits</code> un élément <code>li</code> pour chaque fruit du
        tableau.
      </p>
    }
    initialCode={dedent /* typescript */ `
      const fruits: string[] = ['pomme', 'poire', 'kiwi']
      const liste = document.querySelector('#fruits')!
    `}
    tests={(expect) => ({
      'La liste a 3 éléments': expect.dom('#fruits > li').toHaveCount(3),
      'Le premier est la pomme': expect.dom('#fruits > li:first-child').toHaveText('pomme'),
    })}
  />
)

export const Counter = () => (
  <JavaScriptCode
    id="demo-js-compteur"
    framework="solid"
    layout="side"
    lang="typescript"
    prompt={
      <p>
        Écrivez un composant <code>App</code>
        {'\u00a0'}: un bouton qui affiche le nombre de clics.
      </p>
    }
    initialCode={dedent /* tsx */ `
      import { createSignal } from 'solid-js'

      function App() {
        return <button></button>
      }
    `}
    tests={(expect) => ({
      'Le bouton affiche 0': expect.dom('button').toHaveText('0'),
      'Deux clics donnent 2': expect.click('button').click('button').dom('button').toHaveText('2'),
    })}
  />
)
