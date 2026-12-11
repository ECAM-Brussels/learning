import { Meta } from '@learning/components'
import { useLocation } from '@solidjs/router'
import { paths } from '../router'

/** Any address that no page has. The site is a single-page app: the server still answers 200. */
export default function NotFound() {
  const location = useLocation()
  return (
    <Meta title="Page introuvable" toc={false}>
      <main class="rounded-b-xl bg-white p-8 shadow-sm">
        <h1 class="mb-2 text-3xl font-bold text-sky-900">Page introuvable</h1>
        <p class="mb-6 text-gray-600">
          Aucune page ne se trouve à l'adresse <code>{location.pathname}</code>. Elle a peut-être
          été déplacée, ou l'adresse contient une faute de frappe.
        </p>
        <a
          href={paths()}
          class="inline-block rounded-lg bg-sky-800 px-4 py-2 text-white hover:bg-sky-900"
        >
          Retour à l'accueil
        </a>
      </main>
    </Meta>
  )
}
