/**
 * @see https://prettier.io/docs/configuration
 * @type {import("prettier").Config}
 */
const config = {
  plugins: ['prettier-plugin-organize-imports', 'prettier-plugin-tailwindcss'],
  printWidth: 100,
  semi: false,
  singleQuote: true,
  // Sorts classes as the site's Tailwind theme defines them, in attributes and in these calls.
  tailwindStylesheet: './apps/ecam/src/style.css',
  tailwindFunctions: ['tw', 'cn'],
}

export default config
