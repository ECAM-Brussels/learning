/** The questions of every dynamic programme, left for the teacher, or the students, to answer. */
export function Questions() {
  return (
    <ol class="space-y-6">
      <li>
        <strong>Subproblems</strong>: which smaller problems of the same kind do we solve, and how
        many are there?
      </li>
      <li>
        <strong>Base cases</strong>: which subproblems are small enough to answer directly?
      </li>
      <li>
        <strong>Guess</strong>: what don't we know, so that we try every possibility and keep the
        best?
      </li>
      <li>
        <strong>Recurrence</strong>: how does a subproblem combine the answers of smaller ones, for
        each guess?
      </li>
      <li>
        <strong>Complexity</strong>: the number of subproblems times the time per subproblem,
        recursive calls apart.
      </li>
    </ol>
  )
}
