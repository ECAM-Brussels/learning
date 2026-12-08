import { defineSkills } from './define'

export const python = defineSkills({
  'python/expressions': {
    label: { fr: 'Calculer avec Python', en: 'Computing with Python' },
  },
  'python/variables': {
    label: { fr: 'Utiliser des variables', en: 'Using variables' },
    requires: ['python/expressions'],
  },
  'python/floating-point': {
    label: { fr: 'Nombres à virgule et binaire', en: 'Floating-point numbers and binary' },
  },
  'python/functions': {
    label: { fr: 'Définir et appeler une fonction', en: 'Defining and calling a function' },
    requires: ['python/variables'],
  },
  'python/numpy': {
    label: { fr: 'Calcul vectoriel avec NumPy', en: 'Vector computations with NumPy' },
    requires: ['python/expressions'],
    children: {
      'python/numpy/elementwise': {
        label: { fr: 'Opérations composante par composante', en: 'Elementwise operations' },
      },
      'python/numpy/norm': { label: { fr: "Norme d'un vecteur", en: 'Norm of a vector' } },
      'python/numpy/products': {
        label: { fr: 'Produits scalaire et vectoriel', en: 'Dot and cross products' },
      },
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
