FROM oven/bun:1.4.5 AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY --parents apps/*/package.json content/package.json packages/*/package.json ./
RUN bun install --frozen-lockfile --filter '@learning/ecam' --filter '@learning/content'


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


FROM deps AS prod
COPY --from=build /app/apps/ecam/server.ts ./apps/ecam/server.ts
COPY --from=build /app/apps/ecam/dist ./apps/ecam/dist
COPY --from=build /app/packages ./packages
WORKDIR /app/apps/ecam

CMD ["bun", "run", "server.ts"]