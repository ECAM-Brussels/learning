import { defineSkills } from './define'

export const python = defineSkills({
  'python/floating-point': {
    label: { fr: 'Nombres à virgule et binaire', en: 'Floating-point numbers and binary' },
  },
  'python/functions': {
    label: { fr: 'Définir et appeler une fonction', en: 'Defining and calling a function' },
  },
  'python/numpy': {
    label: { fr: 'Calcul vectoriel avec NumPy', en: 'Vector computations with NumPy' },
    children: {
      'python/numpy/elementwise': {
        label: { fr: 'Opérations composante par composante', en: 'Elementwise operations' },
      },
      'python/numpy/norm': { label: { fr: "Norme d'un vecteur", en: 'Norm of a vector' } },
      'python/numpy/linspace': {
        label: { fr: 'Vecteurs linéairement espacés', en: 'Evenly spaced vectors' },
      },
    },
  },
  'python/plotting': {
    label: { fr: "Tracer le graphe d'une fonction", en: 'Plotting the graph of a function' },
    requires: ['python/functions', 'python/numpy/elementwise', 'python/numpy/linspace'],
  },
})
