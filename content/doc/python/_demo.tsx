import { Code } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { gives } from '@learning/exercises/python/mistakes'
import { dedent } from 'es-toolkit/string'

export const Square = () => (
  <PythonCode
    id="demo-carre"
    prompt={
      <p>
        Définissez une fonction <code>carre</code> qui renvoie le carré d'un nombre.
      </p>
    }
    initialCode={dedent /* python */ `
      def carre(x):
          pass
    `}
    tests={(expect) => ({
      'carre(3) vaut 9': expect.with('carre(3)').toReturn(9),
      'carre(-2) vaut 4': expect.with('carre(-2)').toReturn(4),
      'carre(0.5) vaut 0.25': expect.with('carre(0.5)').toReturn(0.25),
    })}
  />
)

export const Average = () => (
  <PythonCode
    id="demo-moyenne"
    prompt={
      <p>
        Corrigez le programme, qui doit afficher la moyenne des <code>notes</code>.
      </p>
    }
    initialCode={dedent /* python */ `
      notes = [12, 15, 9]
      print(sum(notes) / len(note))
    `}
    tests={(expect) => ({ 'La moyenne est affichée': expect.toShow(12) })}
  />
)

export const Angle = () => (
  <PythonCode
    id="demo-angle"
    math
    prompt={
      <p>
        Calculez, en degrés, l'angle dont le cosinus vaut <code>0.5</code>.
      </p>
    }
    initialCode={dedent /* python */ `
      import numpy as np
      np.arccos(0.5)
    `}
    tests={(expect) => ({ 'Résultat final': expect.toShow(60) })}
    mistakes={(expect) => ({
      'Ton angle est en radians\u00a0: convertis-le en degrés avec `np.degrees(…)`.': gives(
        expect,
        'import numpy as np\nnp.arccos(0.5)',
      ),
    })}
  />
)

export const Greeting = () => (
  <PythonCode
    id="demo-bonjour"
    prompt={
      <p>
        Écrivez un programme qui demande un nom avec <code>input</code>, puis affiche{' '}
        <code>Bonjour</code> suivi de ce nom.
      </p>
    }
    initialCode={/* python */ `nom = input("Votre nom ? ")`}
    tests={(expect) => ({
      'Bonjour Alice': expect.withInput('Alice').toShow('Bonjour Alice'),
      'Bonjour Bob': expect.withInput('Bob').toShow('Bonjour Bob'),
    })}
  />
)

export const Sliders = () => (
  <Code lang="python" run math>
    {dedent /* python */ `
      import numpy as np
      import matplotlib.pyplot as plt
      from ipywidgets import interact

      @interact(a=(-3.0, 3.0), b=(-5, 5), f={"Sinus": np.sin, "Cosinus": np.cos}, grille=True)
      def trace(a=1.0, b=0, f=np.sin, grille=True):
          x = np.linspace(-2 * np.pi, 2 * np.pi, 400)
          plt.plot(x, a * f(x) + b)
          plt.ylim(-8, 8)
          plt.grid(grille)
    `}
  </Code>
)
