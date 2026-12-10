import { defineSkills } from './define'

export const geometry = defineSkills({
  'geometry/pythagoras': {
    label: { fr: 'Théorème de Pythagore', en: 'Pythagorean theorem' },
  },
  'geometry/vectors': {
    label: { fr: 'Vecteurs du plan', en: 'Vectors of the plane' },
    children: {
      'geometry/vectors/norm': {
        label: { fr: "Norme d'un vecteur", en: 'Norm of a vector' },
        requires: ['geometry/pythagoras'],
      },
    },
  },
  'geometry/trigonometry': {
    label: { fr: 'Trigonométrie dans le triangle rectangle', en: 'Right-triangle trigonometry' },
    children: {
      'geometry/trigonometry/angle': {
        label: {
          fr: "Calculer un angle d'un triangle rectangle",
          en: 'Finding an angle of a right triangle',
        },
      },
    },
  },
})
