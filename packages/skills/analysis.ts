import { defineSkills } from './define'

export const analysis = defineSkills({
  'analysis/derivatives': {
    label: { fr: 'Dériver une fonction', en: 'Differentiating a function' },
  },
  'analysis/integrals': {
    label: { fr: 'Intégrer une fonction', en: 'Integrating a function' },
    requires: ['analysis/derivatives'],
    children: {
      'analysis/integrals/table': {
        label: {
          fr: 'Primitives usuelles et linéarité',
          en: 'Standard antiderivatives and linearity',
        },
      },
      'analysis/integrals/definite': {
        label: { fr: 'Calculer une intégrale définie', en: 'Evaluating a definite integral' },
        requires: ['analysis/integrals/table'],
      },
      'analysis/integrals/substitution': {
        label: { fr: 'Intégration par substitution', en: 'Integration by substitution' },
        requires: ['analysis/integrals/table'],
      },
      'analysis/integrals/parts': {
        label: { fr: 'Intégration par parties', en: 'Integration by parts' },
        requires: ['analysis/integrals/table'],
        children: {
          'analysis/integrals/parts/cyclic': {
            label: { fr: 'Intégration par parties cyclique', en: 'Cyclic integration by parts' },
          },
        },
      },
      'analysis/integrals/partial-fractions': {
        label: {
          fr: 'Décomposition en fractions simples',
          en: 'Partial fraction decomposition',
        },
        requires: ['analysis/integrals/table'],
      },
      'analysis/integrals/trigonometric-identities': {
        label: { fr: 'Formules trigonométriques', en: 'Trigonometric identities' },
        requires: ['analysis/integrals/table'],
      },
      'analysis/integrals/trigonometric-substitution': {
        label: {
          fr: 'Substitution trigonométrique',
          en: 'Trigonometric substitution',
        },
        requires: ['analysis/integrals/substitution'],
      },
    },
  },
})
