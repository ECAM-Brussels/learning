# Préférences du cours IA1M

L'enseignant lit et modifie ce code :
la lisibilité passe avant tout, quitte à répéter quelques lignes.
Suivez chaque section ci-dessous pour écrire ou modifier un exercice.
Les notations et la mise en forme des pages de Matrices sont dans `matrices/AGENTS.md`.

## Avant d'écrire

- Préférez ce qui existe déjà :
  les méthodes de `expr` (`x.add(y)`, `x.dot(y)`, `x.det(y, z)`, `x.ratio(y)`, `x.dot(y).expanded()`, …),
  les exercices `Simple` et `MultipleChoice` (`packages/exercises`),
  es-toolkit (`randomInt`, `sample`, `shuffle`, `range`, `sum`).
  Regardez comment font les autres cours (par exemple `MA1M/diagnostic-test`).
- **Demandez d'abord à l'enseignant**
  avant de créer un exercice destiné à plusieurs autres (un exercice auxiliaire comme `VectorAnswer`),
  et avant de modifier du code partagé (`packages/core`, `packages/components`, `packages/exercises`).
  Dites quel exercice ou quelle fonction existante s'en approche le plus, et ce qui lui manque :
  l'améliorer peut mieux servir toute la plateforme.
- En cas de doute sur la façon de construire un exercice, demandez.

## Exercices

### Quel type d'exercice

Les exercices vont dans le fichier `*.exercises.tsx` de la page, jamais dans le MDX,
où l'éditeur ne peut pas les vérifier ;
la page MDX utilise chacun en une ligne, `<Exercise.Preparation />`.

| La question                                                      | S'écrit                                                                    |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| un nombre à calculer                                             | `createDerivedStep(Simple, …)`, avec `grade` et un `feedback` détaillé     |
| un vecteur de ℝ³ à calculer                                      | `createDerivedStep(VectorAnswer, …)` (`matrices/questions.shared.tsx`)     |
| un choix multiple                                                | `createDerivedStep(MultipleChoice, …)`, avec `shuffle: true` et `feedback` |
| un choix multiple posé une fois, aux données fixes               | `<MultipleChoice … shuffle feedback={…} />` sur place                      |
| plusieurs réponses, un retour qui utilise la réponse, des suites | `createStep`, avec l'énoncé et son `<Attempt>`, `grade` et `feedback`      |

- Donnez toujours à un exercice dérivé son propre `name`, dans le quatrième argument,
  préfixé `'IA1M/<chapitre>/<question>'`, comme `'IA1M/vectors/dot-product'` :
  sans lui, les réponses sont sauvegardées sous le nom de l'exercice de départ.
  Ne changez jamais un nom une fois que des étudiant·es ont répondu.
- Pas d'exercice intermédiaire (comme un « concept check » générique),
  ni de composant auxiliaire pour un morceau de retour :
  chaque question porte son propre retour.
- Quand un exercice ressemble à un exercice existant, dites dans son commentaire ce qu'il ajoute.

### Données

- Déclarez les vecteurs `'vector'`, et calculez avec les méthodes de `expr` ;
  n'utilisez `.N()` que pour donner des nombres à une figure.
- Les données d'un exercice sont des nombres, du texte ou des vecteurs, jamais du JSX, qui n'est pas sauvegardé :
  l'exercice construit son énoncé et son retour à partir de ses données.

### Calcul sur place

Calculez une valeur là où elle sert, dans `prompt`, `grade` ou `feedback`,
jamais dans une fonction auxiliaire en haut du fichier :
le lecteur voit alors tout le calcul au même endroit.

- Dans `feedback`, définissez de petites fonctions comme `const value = () => …`
  et appelez-les dans le JSX, pour qu'elles lisent `ctx.data` au moment de l'affichage.
- N'utilisez un `v.transform` dans le schéma des données que pour une valeur
  dont plusieurs parties parmi `prompt`, `grade` et `feedback` ont besoin,
  et qui demande plus d'une ligne
  (exemple : `Multiple` dans `matrices/vectors.exercises.tsx`).
- Pour écrire 1𝐱 comme 𝐱 et −1𝐱 comme −𝐱, définissez dans l'exercice
  `const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)`.

### Énoncé

Écrivez la question comme une phrase, avec ses formules dans le texte :

```tsx
prompt: (
  <p>
    Compute the dot product of {tex`\mathbf{x}=${data.x}`} and {tex`\mathbf{y}=${data.y}`}.
  </p>
),
```

Pour centrer une formule sur sa propre ligne, écrivez le gabarit `tex` sur plusieurs lignes,
plutôt qu'une `<div>` ou `tex.display` :

```mdx
{tex`
\mathbf{x}=${ctx.data.x}`}
```

Une formule centrée, un `<Attempt>` ou une figure est un bloc :
ne le mettez jamais dans un `<p>`, ce qui est du HTML invalide que le navigateur réarrange.

### Retour

Commencez par « Right! » ou « Not quite. »,
puis donnez la solution détaillée ou l'explication, avec les nombres de l'étudiant·e :

```tsx
feedback: (ctx) => (
  <>
    <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
    {tex`
    \mathbf{x}^T\mathbf{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${ctx.data.x.dot(ctx.data.y)}`}
  </>
),
```

`x.dot(y).expanded()` écrit un produit scalaire en détail, les nombres négatifs entre parenthèses,
et `x.dot(x).expanded()` le carré d'une norme comme une somme de carrés.

### Données aléatoires

Pour des questions aux nombres aléatoires, utilisez une simple `<Sequence>`,
dont les exercices sont tous visibles à la fois,
et donnez à chaque exercice ses données sous forme de fonction : `<DotProduct data={dotProduct} />`.
Les nombres sont tirés une seule fois, sauvegardés avec la réponse et restitués à la visite suivante.

- Écrivez la fonction qui tire les nombres, `dotProduct()`,
  juste avant son exercice, `DotProduct`,
  avec `randomInt` d'es-toolkit (`randomInt(-6, 7)` tire de −6 à 6),
  `sample` (`sample([-3, -2, -1, 1, 2, 3])` pour un entier non nul) et `shuffle`.
- N'utilisez pas de banque de questions (`defineSkill`, `createQuestionBank`),
  sauf pour un entraînement sans fin de nouvelles questions.

Exemple : `Preparation` dans `matrices/exercises-1.preparation.exercises.tsx`.

### Annotations de type

Écrivez-en le moins possible, et laissez TypeScript déduire les types.
N'annotez que là où la déduction est impossible,
comme les paramètres d'une fonction ou d'un composant de premier niveau.
Passez les valeurs directement en attributs JSX,
plutôt que de construire d'abord un objet typé à étaler :

```tsx
<Draw2D target={ctx.data} locked={ctx.state.correct === true} />
```

### Séances d'exercices

Chaque séance est une page `matrices/exercises-N.mdx`,
dont les exercices sont dans `exercises-N.exercises.tsx`,
en deux parties, chacune une `<Sequence>` :

- **Preparation**, faite à la maison avant la séance :
  de courts calculs et des questions de compréhension, aux nombres aléatoires.
  Les produits scalaires comptent comme faciles, vus au cours de Calculus.
- **Exercises**, en séance :
  des questions plus difficiles, ou avec un contexte réel,
  aux mêmes nombres pour tout le monde ;
  réutilisez les exercices existants (avec leurs figures de retour), avec d'autres nombres.

Chaque partie a son propre fichier, `exercises-N.preparation.exercises.tsx` et `exercises-N.session.exercises.tsx`,
que `exercises-N.exercises.tsx` réexporte.

### Tests

À côté du fichier d'exercices, dans `*.exercises.test.tsx` :

- appelez quelques centaines de fois chaque fonction qui tire des nombres,
  et vérifiez que chaque question est bien formée ;
- répondez à chaque choix multiple, juste et faux, et vérifiez son retour.

Les réponses corrigées avec `isEqual` sont vérifiées par SymAPI,
dont seuls les tests de core peuvent ajouter les réponses enregistrées :
pour celles-là, testez que la question s'affiche,
et demandez à l'enseignant d'essayer la correction sur le serveur de développement.
