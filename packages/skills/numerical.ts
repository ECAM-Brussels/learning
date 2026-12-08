import { defineSkills } from './define'

export const numerical = defineSkills({
  'numerical/finite-differences': {
    label: { fr: 'Différences finies', en: 'Finite differences' },
    children: {
      'numerical/finite-differences/secant': {
        label: { fr: "Pente d'une sécante", en: 'Slope of a secant' },
      },
      'numerical/finite-differences/difference-quotient': {
        label: { fr: 'Quotient différentiel', en: 'Difference quotient' },
        requires: ['numerical/finite-differences/secant'],
      },
    },
  },
  'numerical/automatic-differentiation': {
    label: { fr: 'Dérivation automatique', en: 'Automatic differentiation' },
    children: {
      'numerical/automatic-differentiation/dual-numbers': {
        label: { fr: 'Calculer avec les nombres duaux', en: 'Computing with dual numbers' },
      },
      'numerical/automatic-differentiation/tangent': {
        label: { fr: "Tangente à partir d'un nombre dual", en: 'Tangent from a dual number' },
        requires: ['numerical/automatic-differentiation/dual-numbers'],
      },
      'numerical/automatic-differentiation/second-derivative': {
        label: { fr: 'Dérivée seconde automatique', en: 'Automatic second derivative' },
        requires: ['numerical/automatic-differentiation/dual-numbers'],
      },
    },
  },
  'numerical/newton-raphson': {
    label: { fr: 'Méthode de Newton-Raphson', en: 'Newton-Raphson method' },
    children: {
      'numerical/newton-raphson/root': {
        label: { fr: 'Trouver une racine', en: 'Finding a root' },
        requires: ['numerical/automatic-differentiation/tangent'],
      },
      'numerical/newton-raphson/minimum': {
        label: { fr: 'Trouver un minimum', en: 'Finding a minimum' },
        requires: [
          'numerical/newton-raphson/root',
          'numerical/automatic-differentiation/second-derivative',
        ],
      },
    },
  },
  'numerical/gradient-descent': {
    label: { fr: 'Descente de gradient', en: 'Gradient descent' },
    requires: ['analysis/derivatives'],
  },
  'numerical/taylor': {
    label: { fr: 'Polynômes de Maclaurin', en: 'Maclaurin polynomials' },
    requires: ['numerical/automatic-differentiation/dual-numbers'],
  },
  'numerical/integration': {
    label: { fr: 'Intégration numérique', en: 'Numerical integration' },
    children: {
      'numerical/integration/partition': {
        label: { fr: "Partition d'un intervalle", en: 'Partition of an interval' },
      },
      'numerical/integration/midpoint': {
        label: { fr: 'Méthode du point milieu', en: 'Midpoint rule' },
        requires: ['numerical/integration/partition'],
      },
      'numerical/integration/trapezoid': {
        label: { fr: 'Règle des trapèzes', en: 'Trapezoidal rule' },
        requires: ['numerical/integration/partition'],
      },
      'numerical/integration/simpson': {
        label: { fr: 'Règle de Simpson', en: "Simpson's rule" },
        requires: ['numerical/integration/partition'],
      },
      'numerical/integration/antiderivative': {
        label: { fr: 'Primitive numérique', en: 'Numerical antiderivative' },
        requires: [
          'numerical/integration/partition',
          'numerical/finite-differences/difference-quotient',
        ],
      },
    },
  },
})
