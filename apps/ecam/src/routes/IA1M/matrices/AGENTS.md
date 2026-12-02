# Préférences du cours « Matrices »

## Étudiant·es

Ce cours de Matrices fait partie d'un cours plus large,
« Fondations mathématiques de l'IA » (IA1M).
Il s'adresse aux étudiant·es de 1re année de bachelier en ingénierie,
qui ont suivi auparavant un cours de Calculus de base, à une variable.

Pour ce cours de Matrices, j'ai 7 cours de 90 minutes,
plus 3 séances d'exercices de 90 minutes.

Plus de détails dans le fichier `IA1M/index.mdx`.

## Notations

### L'usage de \cdot

Dans les formules `tex`, n'utilisez jamais `\cdot` pour un multiple scalaire,
seulement pour le produit scalaire.

### Vecteurs et matrices entre parenthèses

Écrivez les vecteurs et les matrices avec `pmatrix`, entre parenthèses,
jamais `bmatrix`.
Le `<LatexDefaults parentheses>` du layout d'IA1M
dessine aussi entre parenthèses les vecteurs que `expr` écrit entre crochets.

### Majuscules

Dans le texte courant en anglais,
écrivez en minuscules les noms de domaines
comme machine learning et artificial intelligence.
Ne leur mettez une majuscule qu'en début de phrase,
dans les titres et en-têtes,
et dans les noms propres (par exemple le titre d'un cours).

## Mise en forme

### Coupure des lignes

Je veux que les lignes soient coupées,
pour qu'aucune ne dépasse 80 caractères :
cela facilite le suivi des modifications sur GitHub.

Pour le texte, coupez après une virgule, un point ou un deux-points.
Pour une formule, surtout pour une matrice, écrivez par exemple :

{tex`
\mathbf{x}=\begin{pmatrix}
x_1 \\
\vdots \\
x_n
\end{pmatrix}`}

plutôt que

{tex`\mathbf{x}=\begin{pmatrix} x_1 \\ \vdots \\ x_n \end{pmatrix}`}

### Formules dans le texte

Ne laissez jamais une formule du texte seule sur sa ligne :
en MDX, une ligne qui ne contient qu'une expression `{...}`
devient un bloc séparé,
et la formule est sortie de sa phrase.
Gardez au moins un mot ou un signe de ponctuation sur la même ligne,
et mettez la ponctuation après la formule, pas dedans :

We can use this linear form to write a linear equation:
{tex`y(\mathbf{x})=\mathbf{\tilde{w}}^T\mathbf{\tilde{x}}=0`}.

plutôt que

We can use this linear form to write a linear equation:
{tex`y(\mathbf{x})=\mathbf{\tilde{w}}^T\mathbf{\tilde{x}}=0.`}

### Figures

Quand vous créez une figure, vérifiez que les étiquettes des objets
ne chevauchent aucune autre information de la figure,
comme les axes, d'autres vecteurs ou des pointes de flèches.
