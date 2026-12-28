# Learning : pages MDX

Ce que VS Code ajoute, pour ce dépôt,
aux pages MDX et au code des cours,
comme le fait l'éditeur du bac à sable (`/playground`) :

- les formules, `$…$` et `$$…$$`, et les gabarits `` tex`…` `` colorés comme du LaTeX ;
- les directives, `:::definition[Titre]`, colorées comme des balises ;
- la formule sous la souris, rendue dans une infobulle,
  ou l'erreur qui empêche la page de la montrer ;
- la complétion des directives après `:::`,
  des exercices et des composants après `<`, avec l'`import` qui leur manque,
  et des compétences dans `skill="…"`, dont la souris donne le nom ;
- une compétence inconnue et un `id` d'exercice déjà pris, soulignés ;
- le plan de la page et ses replis : titres, directives, exercices ;
- l'aperçu d'une page à côté de son code
  (« Learning : Aperçu de la page », <kbd>Ctrl</kbd>+<kbd>K</kbd> <kbd>V</kbd>),
  tel que le serveur de développement la montre,
  qui s'ouvre de lui-même avec une page MDX, sauf une fois fermé ou si `learning.openPreviewAutomatically` est désactivé,
  revient quand la fenêtre se recharge,
  qui suit le fichier ouvert et défile avec lui, ligne à ligne et dans les deux sens ;
  un double clic sur la page ouvre la ligne d'où elle vient, un lien suivi le fichier de la page où il mène,
  et « Se connecter… » la montre à qui l'on veut ;
  le serveur éteint, « Lancer le serveur » lance la tâche « Development server » (ou `learning.serverCommand`),
  et l'aperçu montre la page dès qu'il répond.

Pour les exercices écrits en fichier `.step` (`packages/step`, `/doc/step-files`) :

- les clauses, le TypeScript et les formules colorés ;
- un serveur de langage à lui (`packages/step/server.ts`),
  qui lit chaque fichier avec le TypeScript du dépôt, à côté du serveur natif de l'éditeur, qui n'en lit aucun :
  erreurs soulignées pendant la frappe, type d'un nom au survol, complétion, définition et renommage ;
- ce que fait un mot-clé au survol, et ceux qu'une ligne peut commencer, en complétion ;
- le fichier `.step.tsx` à côté de chaque fichier `.step`, que Git ignore, réécrit dès qu'un fichier `.step` change :
  le serveur TypeScript natif de l'éditeur le lit pour connaître les exercices des pages qui importent le fichier `.step`.

Un bloc ` ```step ` d'une page s'édite de même :
couleurs, indentation après un mot-clé, erreurs, survol et complétion,
sans les complétions de la page à l'intérieur du bloc.
Le serveur de langage démarre dès qu'une page ouverte a un premier bloc.

L'éditeur du bac à sable fait de même :
tous deux tiennent ce qu'ils savent d'une page de `@learning/mdx/language`,
et leurs composants de `@learning/mdx/snippets`.

`bun run install-extension` dans `packages/vscode` la construit et l'installe ;
le conteneur de développement l'installe à chaque ouverture.

`bun run test:vscode` ouvre une page de cours dans VS Code lui-même, sans fenêtre (`e2e/`),
comme le fait la CI ;
`VSCODE_EXECUTABLE` y désigne un VS Code installé, qui évite d'en télécharger un.
