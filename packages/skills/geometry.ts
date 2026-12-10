import { defineSkills } from './define'

export const geometry = defineSkills({
  'geometry/pythagoras': {
    label: { fr: 'Théorème de Pythagore', en: 'Pythagorean theorem' },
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
