import { paths } from '@learning/ecam/router'

export type DocPage = { title: string; href: string; summary: string }
export type DocPart = { title: string; summary: string; pages: DocPage[] }

/**
 * The teachers' parts, in the order they are read:
 * the sidebar, the links to the previous and next pages and the home page follow it.
 * A part's first page is the index of its folder.
 */
const teachers: DocPart[] = [
  {
    title: 'Prendre en main',
    summary: 'Essayer la plateforme, l’installer, et publier ce que vous écrivez.',
    pages: [
      {
        title: 'Premiers pas',
        href: paths.doc.start(),
        summary: 'Une page, une formule et un exercice, en quelques minutes.',
      },
      {
        title: 'Le bac à sable',
        href: paths.doc.start.playground(),
        summary: 'Écrire une page dans le navigateur, sans rien installer.',
      },
      {
        title: 'Installer la plateforme',
        href: paths.doc.start.setup(),
        summary: 'Une copie du site sur votre ordinateur, et l’éditeur qui va avec.',
      },
      {
        title: 'Organiser un cours',
        href: paths.doc.start.courses(),
        summary: 'Les dossiers, les pages, leurs adresses et leurs en-têtes.',
      },
      {
        title: 'Publier ses modifications',
        href: paths.doc.start.publishing(),
        summary: 'De votre ordinateur au site, par une relecture.',
      },
      {
        title: 'Travailler avec l’assistant',
        href: paths.doc.start.assistant(),
        summary: 'Ce que Claude peut écrire pour vous, et comment le lui demander.',
      },
    ],
  },
  {
    title: 'Rédiger des pages',
    summary: 'Le texte d’un cours : formules, encadrés, code, figures, présentations et vidéos.',
    pages: [
      {
        title: 'Le texte et les formules',
        href: paths.doc.pages(),
        summary: 'Markdown, LaTeX, les liens et la typographie française.',
      },
      {
        title: 'Encadrés et mise en page',
        href: paths.doc.pages.blocks(),
        summary: 'Définitions, exemples, démonstrations pas à pas, colonnes.',
      },
      {
        title: 'Du code dans une page',
        href: paths.doc.pages.code(),
        summary: 'Du code coloré, et du Python que l’étudiant·e exécute.',
      },
      {
        title: 'Les figures',
        href: paths.doc.pages.figures(),
        summary: 'Des figures fixes en SVG, et d’autres qu’on manipule.',
      },
      {
        title: 'Les présentations',
        href: paths.doc.pages.slides(),
        summary: 'Des diapositives écrites dans la page, à projeter.',
      },
      {
        title: 'Les vidéos',
        href: paths.doc.pages.videos(),
        summary: 'YouTube, GeoGebra, et des vidéos commentées écrites comme un script.',
      },
    ],
  },
  {
    title: 'Poser des exercices',
    summary:
      'Placer dans une page les exercices qui existent, et suivre ce qu’en font les étudiant·es.',
    pages: [
      {
        title: 'Placer un exercice',
        href: paths.doc.exercises(),
        summary: 'Un exercice, une séquence, leurs options.',
      },
      {
        title: 'Les exercices prêts à l’emploi',
        href: paths.doc.exercises.catalog(),
        summary: 'Algèbre, analyse, géométrie, calcul numérique, chacun en action.',
      },
      {
        title: 'Les choix multiples',
        href: paths.doc.exercises.choices(),
        summary: 'Une question, des choix, une ou plusieurs bonnes réponses.',
      },
      {
        title: 'Les questions aléatoires',
        href: paths.doc.exercises.random(),
        summary: 'Une sorte de question, tirée au hasard autant de fois qu’on veut.',
      },
      {
        title: 'Les compétences',
        href: paths.doc.exercises.skills(),
        summary: 'Le graphe que partagent les cours, et la maîtrise de chaque étudiant·e.',
      },
      {
        title: 'Tests et corrections',
        href: paths.doc.exercises.exams(),
        summary: 'Un test à heure fixe, les signalements et la recorrection.',
      },
    ],
  },
  {
    title: 'Écrire un exercice',
    summary: 'Créer un exercice qui n’existe pas encore, dans le langage des exercices.',
    pages: [
      {
        title: 'Un premier exercice',
        href: paths.doc.steps(),
        summary: 'Une question, sa correction, et comment le langage se lit.',
      },
      {
        title: 'Données et réponses',
        href: paths.doc.steps.data(),
        summary: 'Ce que la page donne à l’exercice, et ce que l’étudiant·e répond.',
      },
      {
        title: 'L’énoncé et les textes',
        href: paths.doc.steps.text(),
        summary: 'Insérer des valeurs, des formules, des figures, et choisir ses mots.',
      },
      {
        title: 'Valeurs et corrections',
        href: paths.doc.steps.values(),
        summary: 'Ce que l’exercice calcule, et ce qui rend une réponse juste.',
      },
      {
        title: 'Le calcul formel',
        href: paths.doc.steps.expressions(),
        summary: 'Expressions, vecteurs, matrices et grandeurs.',
      },
      {
        title: 'Où écrire un exercice',
        href: paths.doc.steps.files(),
        summary: 'Dans la page, dans un fichier, ou pour tous les cours ; et le faire durer.',
      },
      {
        title: 'En physique',
        href: paths.doc.steps.physics(),
        summary: 'Analyse dimensionnelle et erreurs sur un résultat numérique.',
      },
      {
        title: 'En chimie',
        href: paths.doc.steps.chemistry(),
        summary: 'Formules, équations, équilibrage et stœchiométrie.',
      },
    ],
  },
  {
    title: 'Guider l’étudiant·e',
    summary: 'Après une réponse fausse, une conversation qui retrouve ce qui bloque.',
    pages: [
      {
        title: 'Une conversation',
        href: paths.doc.feedback(),
        summary: 'Ce que le coach dit, et où va l’étudiant·e ensuite.',
      },
      {
        title: 'Les erreurs fréquentes',
        href: paths.doc.feedback.mistakes(),
        summary: 'Reconnaître une erreur, la faire nommer, donner un conseil.',
      },
      {
        title: 'Construire pas à pas',
        href: paths.doc.feedback.scaffolding(),
        summary: 'Poser d’autres exercices, et partager un guidage entre plusieurs.',
      },
      {
        title: 'Vérifier un guidage',
        href: paths.doc.feedback.testing(),
        summary: 'Des exemples rejoués, et des conversations écrites comme des tests.',
      },
      {
        title: 'Conseils pédagogiques',
        href: paths.doc.feedback.advice(),
        summary: 'Ce qui aide vraiment, d’après les exercices déjà écrits.',
      },
    ],
  },
  {
    title: 'Exercices de programmation',
    summary: 'L’étudiant·e écrit du code dans la page, et la plateforme le corrige.',
    pages: [
      {
        title: 'Python',
        href: paths.doc.code(),
        summary: 'Vérifications, erreurs fréquentes, graphiques et curseurs.',
      },
      {
        title: 'JavaScript',
        href: paths.doc.code.javascript(),
        summary: 'Fonctions, composants Solid et React, requêtes à un serveur.',
      },
    ],
  },
  {
    title: 'Aller plus loin',
    summary: 'Montrer la plateforme à des collègues.',
    pages: [
      {
        title: 'Présenter la plateforme',
        href: paths.doc.presentation(),
        summary: 'Une présentation qui fonctionne pendant qu’on la montre.',
      },
    ],
  },
]

/** The developers' parts: how the platform is built, for whoever changes it rather than a course. */
const developers: DocPart[] = [
  {
    title: 'Le dépôt',
    summary: 'Ce que contient le dépôt, comment le lancer, le tester et le publier.',
    pages: [
      {
        title: 'Vue d’ensemble',
        href: paths.doc.dev(),
        summary: 'Les applications, les paquets, et ce qui passe de l’un à l’autre.',
      },
      {
        title: 'Travailler sur le dépôt',
        href: paths.doc.dev.workflow(),
        summary: 'Le conteneur, les commandes, les branches et la relecture.',
      },
      {
        title: 'Les tests',
        href: paths.doc.dev.testing(),
        summary: 'Chaque suite, ce qu’elle protège, et quand la lancer.',
      },
      {
        title: 'Intégration et déploiement',
        href: paths.doc.dev.deployment(),
        summary: 'La CI, la file de fusion, les aperçus et la production.',
      },
    ],
  },
  {
    title: 'Les exercices',
    summary: 'Ce qu’est une étape, comment elle s’enregistre, et le langage qui l’écrit.',
    pages: [
      {
        title: 'Une étape en TypeScript',
        href: paths.doc.dev.steps(),
        summary: 'createStep, ses données, ses valeurs, et l’équivalent de chaque clause.',
      },
      {
        title: 'Le guidage en TypeScript',
        href: paths.doc.dev.steps.feedback(),
        summary: 'feedback(), son enregistrement des étapes, et ce que les outils en vérifient.',
      },
      {
        title: 'Les réponses enregistrées',
        href: paths.doc.dev.steps.saving(),
        summary: 'Ce qui est enregistré, les noms permanents et les migrations.',
      },
      {
        title: 'Le compilateur des fichiers .step',
        href: paths.doc.dev.steps.compiler(),
        summary: 'Du fichier au TypeScript, et l’aide des éditeurs.',
      },
    ],
  },
  {
    title: 'Le calcul',
    summary: 'Les expressions, et les deux moteurs qui y répondent.',
    pages: [
      {
        title: 'Expressions et SymAPI',
        href: paths.doc.dev.expressions(),
        summary: 'Compute Engine dans le navigateur, SymPy sur le serveur.',
      },
    ],
  },
  {
    title: 'Le site',
    summary: 'SolidJS, le rendu sur le serveur, les composants et les outils autour.',
    pages: [
      {
        title: 'La réactivité',
        href: paths.doc.dev.site(),
        summary: 'Signaux, memos et effets : ce qui se met à jour, et quand.',
      },
      {
        title: 'Le rendu sur le serveur',
        href: paths.doc.dev.site.rendering(),
        summary: 'L’hydratation, ce qui ne s’affiche que dans le navigateur, et l’attente.',
      },
      {
        title: 'Les composants',
        href: paths.doc.dev.site.components(),
        summary: 'Figures, tableaux interactifs, classes Tailwind.',
      },
      {
        title: 'Le bac à sable',
        href: paths.doc.dev.site.playground(),
        summary: 'Une page d’un visiteur, compilée sur le serveur et isolée dans un cadre.',
      },
      {
        title: 'L’extension VS Code',
        href: paths.doc.dev.site.vscode(),
        summary: 'Ce que l’éditeur sait d’une page, et d’où il le tient.',
      },
    ],
  },
  {
    title: 'La conception',
    summary: 'Les choix qui portent la plateforme, et pourquoi.',
    pages: [
      {
        title: 'La conception de la plateforme',
        href: paths.doc.dev.design(),
        summary: 'Un exercice est une conversation, et tout s’écrit en code typé.',
      },
    ],
  },
]

export type DocMode = { title: string; audience: string; home: string; parts: DocPart[] }

/** The two ways to read the documentation, each with its parts: the sidebar shows the mode of the page read. */
export const modes = {
  teachers: {
    title: 'Enseignant·es',
    audience: 'Écrire un cours, ses pages et ses exercices.',
    home: paths.doc.start(),
    parts: teachers,
  },
  developers: {
    title: 'Développeur·ses',
    audience: 'Comprendre et changer la plateforme elle-même.',
    home: paths.doc.dev(),
    parts: developers,
  },
} satisfies Record<string, DocMode>

/** The pages of a mode in reading order, each with its part. */
export const listPages = (mode: DocMode) =>
  mode.parts.flatMap((part) => part.pages.map((page) => ({ ...page, part, mode })))

/** The title of the part whose first page is `href`, the index of the part's folder. */
export const findPartTitle = (href: string) => {
  const parts = [...modes.teachers.parts, ...modes.developers.parts]
  const part = parts.find((each) => String(each.pages[0]?.href) === href)
  if (!part) throw new Error(`No part of the documentation starts at ${href}`)
  return part.title
}
