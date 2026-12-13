import { twMerge } from 'tailwind-merge'

/**
 * Marks a list of Tailwind classes kept outside a `class` attribute, ``tw`px-3 py-1` ``,
 * so that ESLint, Prettier and the editor check and sort it as they do an attribute.
 * It takes no `${…}`: combine lists with `cn`, or an array in `class`.
 */
export const tw = (strings: TemplateStringsArray) => strings.join('')

/**
 * Joins lists of Tailwind classes, a later class replacing an earlier one that sets the same property:
 * a `class` prop overrides a component's defaults, whatever order the CSS gives them.
 */
export const cn = twMerge
