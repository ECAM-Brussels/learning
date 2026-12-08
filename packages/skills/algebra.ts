import { defineSkills } from './define'

export const algebra = defineSkills({
  'algebra/expanding': { label: 'Développer une expression' },

  'algebra/remarkable-identities': { label: 'Produits remarquables' },

  'algebra/polynomial-roots': { label: "Trouver une racine d'un polynôme" },

  'algebra/factoring': {
    label: 'Factoriser un polynôme',
    requires: ['algebra/expanding'],
    children: {
      'algebra/factoring/common-factor': { label: 'Mettre en évidence' },
      'algebra/factoring/difference-of-squares': {
        label: 'Différence de deux carrés',
        requires: ['algebra/remarkable-identities'],
      },
      'algebra/factoring/perfect-square': {
        label: 'Trinôme carré parfait',
        requires: ['algebra/remarkable-identities'],
      },
      'algebra/factoring/from-roots': {
        label: 'Factoriser à partir des racines',
        requires: ['algebra/polynomial-roots'],
        children: {
          'algebra/factoring/factor-of-root': {
            label: 'Facteur associé à une racine',
          },
        },
      },
    },
  },

  'algebra/completing-the-square': {
    label: 'Compléter le carré',
    requires: ['algebra/remarkable-identities'],
    children: {
      'algebra/completing-the-square/monic': { label: 'Polynôme unitaire' },
      'algebra/completing-the-square/general': {
        label: 'Cas général',
        requires: ['algebra/completing-the-square/monic'],
      },
    },
  },
})
