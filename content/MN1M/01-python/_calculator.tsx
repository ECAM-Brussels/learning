import { Print } from '@learning/exercises/python/Print'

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
