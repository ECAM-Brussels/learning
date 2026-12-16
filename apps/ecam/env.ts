import * as v from 'valibot'

export default {
  server: {
    SYMAPI_URL: v.pipe(v.string(), v.url()),
    DATABASE_URL: v.pipe(v.string(), v.url()),
    BETTER_AUTH_URL: v.pipe(v.string(), v.url()),
    BETTER_AUTH_SECRET: v.pipe(v.string(), v.nonEmpty()),
    MICROSOFT_CLIENT_ID: v.pipe(v.string(), v.nonEmpty()),
    MICROSOFT_CLIENT_SECRET: v.pipe(v.string(), v.nonEmpty()),
    ADMINS: v.pipe(
      v.string(),
      v.transform((s) => s.split(',')),
    ),
    // Set on preview deployments only: anyone then signs in as anyone, without Microsoft (`packages/auth/preview.ts`).
    PREVIEW: v.optional(v.literal('1')),
  },
}
