import { defineSkills } from './define'

export const algebra = defineSkills({
  'algebra/expanding': {
    label: { fr: 'Développer une expression', en: 'Expanding an expression' },
  },

  'algebra/remarkable-identities': {
    label: { fr: 'Produits remarquables', en: 'Remarkable identities' },
  },

  'algebra/polynomial-division': {
    label: { fr: 'Diviser un polynôme', en: 'Dividing a polynomial' },
    requires: ['algebra/expanding'],
  },

  'algebra/polynomial-roots': {
    label: { fr: "Trouver une racine d'un polynôme", en: 'Finding a root of a polynomial' },
  },

  'algebra/factoring': {
    label: { fr: 'Factoriser un polynôme', en: 'Factoring a polynomial' },
    requires: ['algebra/expanding'],
    children: {
      'algebra/factoring/common-factor': {
        label: { fr: 'Mettre en évidence', en: 'Taking out a common factor' },
      },
      'algebra/factoring/difference-of-squares': {
        label: { fr: 'Différence de deux carrés', en: 'Difference of two squares' },
        requires: ['algebra/remarkable-identities'],
      },
      'algebra/factoring/perfect-square': {
        label: { fr: 'Trinôme carré parfait', en: 'Perfect square trinomial' },
        requires: ['algebra/remarkable-identities'],
      },
      'algebra/factoring/from-roots': {
        label: { fr: 'Factoriser à partir des racines', en: 'Factoring from the roots' },
        requires: ['algebra/polynomial-roots', 'algebra/polynomial-division'],
        children: {
          'algebra/factoring/factor-of-root': {
            label: { fr: 'Facteur associé à une racine', en: 'The factor of a root' },
          },
        },
      },
    },
  },

  'algebra/completing-the-square': {
    label: { fr: 'Compléter le carré', en: 'Completing the square' },
    requires: ['algebra/remarkable-identities'],
    children: {
      'algebra/completing-the-square/monic': {
        label: { fr: 'Polynôme unitaire', en: 'Monic polynomial' },
      },
      'algebra/completing-the-square/general': {
        label: { fr: 'Cas général', en: 'General case' },
        requires: ['algebra/completing-the-square/monic'],
      },
    },
  },
})
