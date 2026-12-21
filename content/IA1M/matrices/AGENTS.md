# About this course "Matrices"

This course of Matrices is a part of a bigger course called
"Fondamental Mathematics for Artificial Intelligence" (IA1M).
This course is intended for 1st year Bachelor students in engineering.
They previously had a basic, univariate Calculus course.

For this Matrices course, I have 7 lessons of 90 minutes each,
plus 3 exercise sessions of 90 minutes each.

You can find more details in the file IA1M/index.mdx

# Formatting

## The use of \cdot

In tex expressions, never use \cdot for a scalar multiple.
Only use it for the dot product.

## Vectors

Write a vector in bold, `\mathbf{x}`, never `\vec{x}` or an arrow written by hand,
in figures too.
The site renders a page's own formulas as it is built,
so a macro of the layout couldn't redefine `\vec` for them.

## Vectors and matrices in parentheses

Write vectors and matrices with `pmatrix`, in parentheses, never `bmatrix`.
The vectors and matrices that `expr` writes, and the vector fields, follow
`<MathNotation matrixDelimiters="parentheses">` in the course's `_layout.tsx`.

## Capital letters

Write field names such as machine learning and artificial intelligence
in lowercase in running text.
Capitalize them only at the start of a sentence,
in titles and headings, and in proper names (e.g. a course title).

## Line cut

I want the lines to be cut, in order to have no lines longer than 80 characters.
This is useful to track changes on Github.

For text, you can cut after a comma or a point or a double point.
For a formula, especially for matrices, do something like this:

{tex`
\mathbf{x}=\begin{pmatrix}
x_1 \\
\vdots \\
x_n
\end{pmatrix}`}

instead of

{tex`\mathbf{x}=\begin{pmatrix} x_1 \\ \vdots \\ x_n \end{pmatrix}`}

## Inline formulas

Never leave an inline formula alone on its own line.
In MDX, a line containing only a `{...}` expression becomes a separate block,
so the formula is taken out of its sentence.
Keep at least one word or punctuation mark on the same line,
and put punctuation after the formula, not inside it:

We can use this linear form to write a linear equation:
{tex`y(\mathbf{x})=\mathbf{\tilde{w}}^T\mathbf{\tilde{x}}=0`}.

instead of

We can use this linear form to write a linear equation:
{tex`y(\mathbf{x})=\mathbf{\tilde{w}}^T\mathbf{\tilde{x}}=0.`}

## Figures

When you generate a figure, make sure the labels of the objects
don't overlap with other information on the figure,
such as the axis or other vectors or arrowheads etc.

# Exercises

## Sequences in the page

Write each `<Sequence>` directly in the MDX page (e.g. `exercises-1/index.mdx`),
with one step per line and its data as props:
never a wrapper component in a `.tsx` file
that builds a Sequence from a list of data.
