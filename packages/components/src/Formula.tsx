import 'katex/dist/katex.min.css'

/**
 * A formula that KaTeX rendered when its page was built, for MDX's `$…$` and `tex` without values:
 * the browser neither loads KaTeX nor renders it again, as it must for `Latex`, whose LaTeX is known only then.
 */
export function Formula(props: { html: string }) {
  // The same element as `Latex`'s, so that the two look alike.
  // eslint-disable-next-line solid/no-innerhtml -- the HTML is KaTeX's rendering of the page's own LaTeX.
  return <span innerHTML={props.html} />
}
