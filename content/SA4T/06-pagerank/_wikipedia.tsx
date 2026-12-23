import { Highlight } from '@learning/components'
import { Sequence } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { dedent } from 'es-toolkit/string'

const SNAPSHOT = 'https://urbain.vaes.uk/static/wikidata.tar'

const START = dedent /* python */ `
  import numpy as np
  import scipy.sparse as sp

  # Articles are numbered from 1 in the files: subtract 1 to number them from 0.
  edges = np.loadtxt("edges.csv", delimiter=",", skiprows=1, dtype=int) - 1
  with open("names.csv", encoding="utf-8") as f:
      names = f.read().splitlines()[1:]
  n = len(names)

  links_out = np.bincount(edges[:, 0], minlength=n)
  rows = ...
  columns = ...
  values = ...
  T = sp.csr_matrix((values, (rows, columns)), shape=(n, n))
`

/**
 * The first half of PageRank on Wikipedia, run on the students' computers:
 * the file is too large for the browser, and its server doesn't allow the page to fetch it.
 */
export const WikipediaMatrix = () => (
  <>
    <p>
      Download <a href={SNAPSHOT}>wikidata.tar</a> (140 MB), extract it, and install NumPy and
      SciPy: <code>pip install numpy scipy</code>. Then complete this code, which builds{' '}
      <code>T</code>.
    </p>
    <Highlight code={START} lang="python" />
  </>
)

/**
 * With the plain transition matrix, every article having a link out, the first articles are
 * United States, United Kingdom, World War II, Latin and France.
 */
export const WikipediaRanking = () => (
  <>
    <p>
      Starting from equal probabilities, apply <code>p = T @ p</code> 100 times.{' '}
      <code>np.argsort(-p)[:10]</code> then gives the ten articles of highest PageRank.
    </p>
    <Sequence id="pagerank-wikipedia">
      <MultipleChoice
        skill="algorithms/graphs/pagerank"
        prompt={() => <p>Which article has the highest PageRank?</p>}
        choices={{ A: 'Wikipedia', B: 'United States', C: 'Earth', D: 'English language' }}
        answer={'B'}
      />
      <MultipleChoice
        skill="algorithms/graphs/pagerank"
        prompt={() => <p>Which article comes third?</p>}
        choices={{ A: 'France', B: 'Germany', C: 'World War II', D: 'Latin' }}
        answer={'C'}
      />
    </Sequence>
  </>
)
