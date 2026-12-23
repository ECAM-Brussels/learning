import { JavaScriptCode } from '@learning/exercises/javascript/Code'
import { dedent } from 'es-toolkit/string'
import { createApi } from './_courses-api'
import source from './_courses-api.ts?raw'

export const Square = () => (
  <JavaScriptCode
    id="demo-js-carre"
    prompt={() => (
      <p>
        Définissez une fonction <code>carre</code> qui renvoie le carré d'un nombre.
      </p>
    )}
    initialCode={dedent /* javascript */ `
      function carre(x) {
      }
    `}
    tests={(expect) => ({
      '`carre` est correcte': expect
        .function('carre')
        .toBehaveLike('const carre = (x) => x * x', [[3], [-2], [0.5]]),
      "Pas d'appel à `Math.pow`": expect.code.not.toCall('Math.pow'),
    })}
  />
)

export const Greeting = () => (
  <JavaScriptCode
    id="demo-js-bonjour"
    prompt={() => (
      <p>
        Écrivez un programme qui demande un nom avec <code>prompt</code>, puis affiche{' '}
        <code>Bonjour</code> suivi de ce nom avec <code>console.log</code>.
      </p>
    )}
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
    prompt={() => (
      <p>
        Ajoutez à la liste <code>#fruits</code> un élément <code>li</code> pour chaque fruit du
        tableau.
      </p>
    )}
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
    prompt={() => (
      <p>
        Écrivez un composant <code>App</code>
        {'\u00a0'}: un bouton qui affiche le nombre de clics.
      </p>
    )}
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

export const Shop = () => (
  <JavaScriptCode
    id="demo-js-courses"
    framework="solid"
    layout="side"
    lang="typescript"
    api={{ create: createApi, source }}
    prompt={() => (
      <>
        <p>
          Le serveur de la liste de courses s'importe avec{' '}
          <code>import {'{ api }'} from './api'</code>
          {'\u00a0'}: <code>api.listerArticles(rayon)</code> donne les articles d'un rayon,{' '}
          <code>'epicerie'</code> ou <code>'frais'</code>, et{' '}
          <code>api.ajouterArticle(article)</code> en ajoute un.
        </p>
        <p>
          Écrivez un composant <code>App</code> qui affiche le nombre d'articles dans un{' '}
          <code>h2</code>, les articles dans une liste <code>ul</code>, deux boutons{' '}
          <code>#epicerie</code> et <code>#frais</code> pour changer de rayon, et un formulaire pour
          ajouter un article.
        </p>
        <ul>
          <li>
            Pendant le premier chargement, affichez un élément de classe <code>chargement</code>.
          </li>
          <li>
            Quand on change de rayon, gardez l'ancienne liste à l'écran, avec{' '}
            <code>aria-busy="true"</code> tant que la nouvelle n'est pas arrivée.
          </li>
          <li>
            Un article ajouté apparaît tout de suite, et disparaît si le serveur le refuse, avec un
            message d'erreur <code>role="alert"</code>.
          </li>
          <li>
            Le nombre d'articles et la liste ne demandent les articles au serveur qu'une fois.
          </li>
        </ul>
      </>
    )}
    initialCode={dedent /* tsx */ `
      import { createSignal, Loading } from 'solid-js'
      import { api } from './api'

      function App() {
        return <p class="chargement">Chargement…</p>
      }
    `}
    tests={(expect) => {
      const ajout = expect.respond().type('input', 'Farine').click('button[type=submit]')
      return {
        'Un message pendant le premier chargement': expect.dom('.chargement').toExist(),
        'Les articles une fois reçus': expect.respond().dom('li').toHaveCount(3),
        'Le nombre d’articles': expect.respond().dom('h2').toHaveText('3 articles'),
        'Une seule requête pour la liste et le nombre': expect
          .respond()
          .calls('listerArticles', ['epicerie'])
          .toHaveCount(1),
        'Changer de rayon ne réaffiche pas le chargement': expect
          .respond()
          .watch()
          .click('#frais')
          .respond()
          .dom('.chargement')
          .never.toExist(),
        'L’ancienne liste reste en attendant la nouvelle': expect
          .respond()
          .watch()
          .click('#frais')
          .respond()
          .dom('li')
          .always.toExist(),
        'La liste indique qu’elle se met à jour': expect
          .respond()
          .click('#frais')
          .dom('ul[aria-busy=true]')
          .toExist(),
        'L’article apparaît avant la réponse du serveur': ajout.dom('li').toHaveText('Farine'),
        'L’article reste une fois enregistré': ajout
          .respond('ajouterArticle')
          .respond()
          .dom('li')
          .toHaveCount(4),
        'L’ajout est annulé si le serveur refuse': ajout
          .fail('ajouterArticle')
          .dom('li')
          .toHaveCount(3),
        'Le refus est expliqué': ajout.fail('ajouterArticle').dom('[role=alert]').toExist(),
      }
    }}
  />
)
