import { createQuestionBank } from '@learning/core'

import { differenceQuotient, dualProduct, newtonRoot, secant, tangent } from './_derivatives'
import { integrationCode, integrationRule, midpoints } from './_integration'
import {
  gradientDescent,
  gradientDirection,
  newtonMinimum,
  secondDerivativeDual,
} from './_optimisation'
import { exactBinary, linspace, missingReturn, norm, segments, vectorPower } from './_python'

export const bank = createQuestionBank(
  exactBinary,
  vectorPower,
  norm,
  linspace,
  missingReturn,
  segments,
  secant,
  differenceQuotient,
  dualProduct,
  tangent,
  newtonRoot,
  secondDerivativeDual,
  newtonMinimum,
  gradientDescent,
  gradientDirection,
  midpoints,
  integrationRule,
  integrationCode,
)

export const Practice = bank.Practice
