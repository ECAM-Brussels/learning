import { defineCourse } from '@learning/skills'

export const course = defineCourse({
  '01-python': ['python/expressions', 'python/variables', 'python/floating-point', 'python/numpy'],
  '02-plots': ['python/functions', 'python/numpy/linspace', 'python/plotting'],
  '03-diff': ['numerical/finite-differences'],
  '04-automatic-differentiation': [
    'numerical/automatic-differentiation',
    'numerical/newton-raphson',
  ],
  '05-optimisation': [
    'numerical/automatic-differentiation/second-derivative',
    'numerical/newton-raphson/minimum',
    'numerical/gradient-descent',
    'numerical/taylor',
  ],
  '06-integration': ['numerical/integration'],
})
