import { Sequence } from '@learning/core'
import { Calculator } from '@learning/exercises/numerical/Calculator'
import { gives } from '@learning/exercises/python/mistakes'
import { Print } from '@learning/exercises/python/Print'
import { dedent } from 'es-toolkit/string'

export const HelloWorld = () => (
  <Print
    id="hello-world"
    message="Vive Python"
    initialCode={/* python */ `print('Hello world')`}
    solution={{ code: /* python */ `print('Vive Python')` }}
    prompt={
      <p>
        Modifiez le code pour afficher le message <code>Vive Python</code> à la place de{' '}
        <code>Hello world</code>. Ensuite, cliquez sur le bouton <strong>Soumettre</strong> pour
        vérifier votre réponse.
      </p>
    }
  />
)

export const PythonAsCalculator = () => (
  <Sequence id="python-as-calculator">
    <Calculator prompt="4^3" answer={4 ** 3} solution={{ code: /* python */ `4**3` }} />
    <Calculator
      prompt="10^{15} + 0.01"
      answer={10 ** 15 + 0.01}
      rounded
      solution={{ code: /* python */ `10**15 + 0.01` }}
    />
    <Calculator
      prompt="0.1 \cdot 0.1"
      answer={0.1 * 0.1}
      inexact={['0.1']}
      solution={{ code: /* python */ `0.1 * 0.1` }}
    />
    <Calculator
      prompt="1.1 + 2.2"
      answer={1.1 + 2.2}
      inexact={['1.1', '2.2']}
      solution={{ code: /* python */ `1.1 + 2.2` }}
    />
    <Calculator
      prompt="0.1 + 0.1 + 0.1 - 0.3"
      answer={0.1 + 0.1 + 0.1 - 0.3}
      inexact={['0.1', '0.3']}
      solution={{ code: /* python */ `0.1 + 0.1 + 0.1 - 0.3` }}
    />
    <Calculator prompt="i^2" answer="(-1+0j)" solution={{ code: /* python */ `1j**2` }} />
    <Calculator
      prompt="\sqrt[3]{5}"
      answer={5 ** (1 / 3)}
      solution={{ code: /* python */ `5 ** (1 / 3)` }}
    />
    <Calculator
      prompt="(3 + 2i)^5"
      answer="(-597+122j)"
      solution={{ code: /* python */ `(3 + 2j)**5` }}
    />
  </Sequence>
)

export const MathLibrary = () => (
  <Sequence id="math-library">
    <Calculator
      prompt="\sqrt{67}"
      answer={Math.sqrt(67)}
      solution={{
        code: dedent /* python */ `
          import math
          math.sqrt(67)
        `,
      }}
    />
    <Calculator
      prompt="\cos {1}"
      answer={Math.cos(1)}
      mistakes={(expect) => ({
        'L’angle est en radians\u00a0: `math.cos(1)` le prend tel quel, sans conversion.': gives(
          expect,
          'import math\nmath.cos(math.radians(1))',
        ),
      })}
      solution={{
        code: dedent /* python */ `
          import math
          math.cos(1)
        `,
      }}
    />
    <Calculator
      prompt="\sin{\frac \pi 4}"
      answer={Math.sin(Math.PI / 4)}
      mistakes={(expect) => ({
        '`math.sin` attend un angle en radians\u00a0: π/4 s’écrit `math.pi / 4`, pas 45.': gives(
          expect,
          'import math\nmath.sin(45)',
        ),
      })}
      solution={{
        code: dedent /* python */ `
          import math
          math.sin(math.pi / 4)
        `,
      }}
    />
    <Calculator
      prompt={`\\log_{10}(85)`}
      // What Python in the browser (Pyodide) gives, compared exactly: JavaScript's Math.log10(85) ends in 9, not 6.
      answer={1.9294189257142926}
      solution={{
        code: dedent /* python */ `
          import math
          math.log10(85)
        `,
      }}
    />
    <Calculator
      prompt="-\log_{10} (1.05 \cdot 10^{-5})"
      answer={-Math.log10(1.05 * 10 ** -5)}
      mistakes={(expect) => ({
        'Il manque le signe `-` devant le logarithme.': gives(
          expect,
          'import math\nmath.log10(1.05e-5)',
        ),
      })}
      solution={{
        code: dedent /* python */ `
          import math
          -math.log10(1.05 * 10**-5)
        `,
      }}
    />
  </Sequence>
)

export function Input(props: { number: number; onChange?: (n: number) => void }) {
  return (
    <input
      class="rounded-sm border border-gray-500 p-2"
      value={props.number}
      onInput={(e) => {
        const newNumber = Number.parseFloat(e.target.value)
        if (!Number.isNaN(newNumber)) {
          props.onChange?.(newNumber)
        }
      }}
    />
  )
}

export const BinaryRepresentation = (props: { value: number }) => {
  const binary = () => props.value.toString(2)
  return (
    <code>
      {binary()}
      {(binary().split('.').at(1)?.length ?? 0) > 10 ? '...' : ''}
    </code>
  )
}
