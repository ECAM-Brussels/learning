# Learning : pages MDX

Ce que VS Code ajoute, pour ce dépôt,
aux pages MDX et au code des cours,
comme le fait l'éditeur du bac à sable (`/playground`) :

- les formules, `$…$` et `$$…$$`, et les gabarits `` tex`…` `` colorés comme du LaTeX ;
- les directives, `:::definition[Titre]`, colorées comme des balises,
  et proposées après `:::` ;
- la formule sous la souris, rendue dans une infobulle,
  ou l'erreur qui empêche la page de la montrer ;
- l'aperçu d'une page à côté de son code
  (« Learning : Aperçu de la page », <kbd>Ctrl</kbd>+<kbd>K</kbd> <kbd>V</kbd>),
  tel que le serveur de développement la montre,
  qui suit le fichier ouvert et le titre en cours de lecture.

`bun run install-extension` dans `packages/vscode` la construit et l'installe ;
le conteneur de développement l'installe à chaque ouverture.
