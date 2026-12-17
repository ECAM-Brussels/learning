import * as v from 'valibot'

export default {
  server: {
    SYMAPI_URL: v.pipe(v.string(), v.url()),
    DATABASE_URL: v.pipe(v.string(), v.url()),
    BETTER_AUTH_URL: v.pipe(v.string(), v.url()),
    BETTER_AUTH_SECRET: v.pipe(v.string(), v.nonEmpty()),
    // Required unless PREVIEW is set, which `auth.ts` checks: a schema here sees one variable at a time.
    MICROSOFT_CLIENT_ID: v.optional(v.pipe(v.string(), v.nonEmpty())),
    MICROSOFT_CLIENT_SECRET: v.optional(v.pipe(v.string(), v.nonEmpty())),
    ADMINS: v.pipe(
      v.string(),
      v.transform((s) => s.split(',')),
    ),
    // 1 on preview deployments and in development (`.env.development`), never in production:
    // anyone then signs in as anyone, without Microsoft (`packages/auth/preview.ts`).
    PREVIEW: v.optional(v.picklist(['0', '1'])),
  },
}
