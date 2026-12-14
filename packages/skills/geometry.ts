import { defineSkills } from './define'

export const geometry = defineSkills({
  'geometry/pythagoras': {
    label: { fr: 'Théorème de Pythagore', en: 'Pythagorean theorem' },
  },
  'geometry/distance': {
    label: { fr: 'Distance entre deux points', en: 'Distance between two points' },
    requires: ['geometry/pythagoras'],
  },
  'geometry/vectors': {
    label: { fr: 'Vecteurs du plan', en: 'Vectors of the plane' },
    children: {
      'geometry/vectors/components': {
        label: { fr: "Composantes d'un vecteur", en: 'Components of a vector' },
      },
      'geometry/vectors/norm': {
        label: { fr: "Norme d'un vecteur", en: 'Norm of a vector' },
        requires: ['geometry/distance', 'geometry/vectors/components'],
      },
    },
  },
  'geometry/trigonometry': {
    label: { fr: 'Trigonométrie dans le triangle rectangle', en: 'Right-triangle trigonometry' },
    children: {
      'geometry/trigonometry/ratios': {
        label: {
          fr: "Écrire le rapport trigonométrique d'un angle",
          en: 'Writing the trigonometric ratio of an angle',
        },
      },
      'geometry/trigonometry/angle': {
        label: {
          fr: "Calculer un angle d'un triangle rectangle",
          en: 'Finding an angle of a right triangle',
        },
        requires: ['geometry/trigonometry/ratios'],
      },
    },
  },
})
