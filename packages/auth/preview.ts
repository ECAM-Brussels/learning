import type { BetterAuthPlugin } from 'better-auth'
import { createAuthEndpoint, createAuthMiddleware } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import 'server-only'
import * as v from 'valibot'

const path = '/preview-sign-in'

/** Who a tester can sign in as in one click: `findRole` reads a role from the address, `ADMINS` included. */
export const previewUsers = {
  student: '24001@ecam.be',
  teacher: 'enseignant@ecam.be',
  admin: 'admin@ecam.be',
}

/** Only a path of the site: an address elsewhere would make the form an open redirect. */
const callbackSchema = v.pipe(
  v.optional(v.string(), '/'),
  // Browsers read `//` and `/\` as the start of another site's address.
  v.transform((url) => (/^\/(?![/\\])/.test(url) ? url : '/')),
)

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.codePointAt(0)};`)

const page = (callbackURL: string) => /* html */ `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connexion de test</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 28rem; margin: 4rem auto; padding: 0 1rem; color: #1f2937 }
  button, input { font: inherit; padding: .5rem .75rem; border-radius: .375rem; border: 1px solid #d1d5db }
  button { cursor: pointer; background: #e0f2fe }
  form { display: flex; gap: .5rem; margin: .5rem 0 }
  input { flex: 1 }
</style>
</head>
<body>
<h1>Connexion de test</h1>
<p>Ce site est un aperçu&nbsp;: on s’y connecte sans Microsoft, sous n’importe quelle adresse.</p>
${Object.entries({
  'Étudiant·e': previewUsers.student,
  'Enseignant·e': previewUsers.teacher,
  Admin: previewUsers.admin,
})
  .map(
    ([label, email]) => `<form method="post">
  <input type="hidden" name="email" value="${email}">
  <input type="hidden" name="callbackURL" value="${escape(callbackURL)}">
  <button>${label} (${email})</button>
</form>`,
  )
  .join('\n')}
<form method="post">
  <input name="email" type="email" required placeholder="adresse@ecam.be" aria-label="Adresse">
  <input type="hidden" name="callbackURL" value="${escape(callbackURL)}">
  <button>Se connecter</button>
</form>
<p>Une adresse commençant par un chiffre est celle d’un·e étudiant·e, une autre en @ecam.be celle d’un·e enseignant·e.</p>
</body>
</html>`

/**
 * Sign-in without Microsoft for preview deployments, whose addresses Microsoft doesn't know:
 * the site's "Se connecter" asks for an address instead, and anyone who reaches the site signs in as anyone.
 * `auth.ts` adds it only when PREVIEW is 1, as on previews and in development, never in production.
 */
export const previewSignIn = () =>
  ({
    id: 'preview-sign-in',
    hooks: {
      before: [
        {
          matcher: (ctx) => ctx.path === '/sign-in/social',
          handler: createAuthMiddleware(async (ctx) => {
            const body = (ctx.body ?? {}) as { callbackURL?: string }
            const callbackURL = v.parse(callbackSchema, body.callbackURL)
            return ctx.json({
              url: `${ctx.context.options.basePath}${path}?callbackURL=${encodeURIComponent(callbackURL)}`,
              redirect: true,
            })
          }),
        },
      ],
    },
    endpoints: {
      previewSignInPage: createAuthEndpoint(
        path,
        { method: 'GET', query: v.object({ callbackURL: callbackSchema }) },
        // eslint-disable-next-line @typescript-eslint/require-await -- An endpoint's handler is async.
        async (ctx) =>
          new Response(page(ctx.query.callbackURL), {
            headers: { 'content-type': 'text/html; charset=utf-8' },
          }),
      ),
      previewSignIn: createAuthEndpoint(
        path,
        {
          method: 'POST',
          // Posted by the page's plain HTML form.
          metadata: { allowedMediaTypes: ['application/x-www-form-urlencoded'] },
          body: v.object({
            email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email()),
            callbackURL: callbackSchema,
          }),
        },
        async (ctx) => {
          const { email, callbackURL } = ctx.body
          const adapter = ctx.context.internalAdapter
          const user =
            (await adapter.findUserByEmail(email))?.user ??
            (await adapter.createUser(
              { email, name: email.split('@')[0]!, emailVerified: true },
              { method: 'preview' },
            ))
          const session = await adapter.createSession(user.id)
          // Signed in inside a frame, as VS Code's preview shows a page in its own (`packages/vscode`):
          // the cookie must reach the frame, which the browser counts as another site's.
          // Only this sign-in, which production lacks; `Secure` holds on http://localhost too.
          const framed = ctx.headers?.get('sec-fetch-dest') === 'iframe'
          await setSessionCookie(
            ctx,
            { session, user },
            false,
            framed ? { sameSite: 'none', secure: true } : undefined,
          )
          throw ctx.redirect(callbackURL)
        },
      ),
    },
  }) satisfies BetterAuthPlugin
