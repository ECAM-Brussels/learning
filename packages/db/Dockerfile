FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
# The fixes `bun install` applies to dependencies (`patchedDependencies`).
COPY patches/ patches/
COPY --parents apps/*/package.json packages/*/package.json ./
RUN bun install --frozen-lockfile --ignore-scripts --filter '@learning/db'
COPY packages/db/ packages/db/
# pg-native: pg's optional native client, which isn't installed.
RUN bun build packages/db/migrate.ts --target=bun --external=pg-native --outfile=dist/migrate.js

# The bundled script beside the migrations, without node_modules.
FROM oven/bun:1.4.5-alpine
WORKDIR /app
COPY --from=build /app/dist/migrate.js ./
COPY packages/db/drizzle/ drizzle/
USER bun
CMD ["bun", "migrate.js"]
