FROM oven/bun:1.4.5 AS deps
WORKDIR /app
COPY package.json bun.lock ./
# The fixes `bun install` applies to dependencies (`patchedDependencies`).
COPY patches/ patches/
COPY --parents apps/*/package.json content/package.json packages/*/package.json ./
RUN bun install --frozen-lockfile --ignore-scripts --filter '@learning/ecam' --filter '@learning/content'


FROM deps AS dev
COPY tsconfig.json ./
COPY packages/ packages/
COPY content/ content/
COPY apps/ecam/ apps/ecam/
CMD ["bun", "run", "--filter", "@learning/ecam", "dev", "--host"]


FROM deps AS build
COPY tsconfig.json ./
COPY packages/ packages/
COPY content/ content/
COPY apps/ecam/ apps/ecam/
RUN bun run --filter '@learning/ecam' build


# Without devDependencies: the server bundle imports only some packages at run time.
FROM oven/bun:1.4.5 AS prod-deps
WORKDIR /app
COPY package.json bun.lock ./
# The fixes `bun install` applies to dependencies (`patchedDependencies`).
COPY patches/ patches/
COPY --parents apps/*/package.json content/package.json packages/*/package.json ./
RUN bun install --frozen-lockfile --ignore-scripts --production --omit=peer --filter '@learning/ecam'


FROM prod-deps AS prod
# Otherwise Bun serves in development mode, with its error pages.
ENV NODE_ENV=production
COPY --from=build /app/apps/ecam/server.ts /app/apps/ecam/csp.ts ./apps/ecam/
COPY --from=build /app/apps/ecam/dist ./apps/ecam/dist
COPY --from=build /app/packages ./packages
WORKDIR /app/apps/ecam
USER bun

CMD ["bun", "run", "server.ts"]