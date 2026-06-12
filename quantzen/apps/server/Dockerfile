FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/shared-crypto/package.json packages/shared-crypto/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
RUN pnpm install --frozen-lockfile

COPY apps/server apps/server
COPY packages/shared-crypto packages/shared-crypto
COPY packages/shared-types packages/shared-types
RUN pnpm --filter @quantzen/shared-types build \
 && pnpm --filter @quantzen/shared-crypto build \
 && pnpm --filter @quantzen/server build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/package.json
COPY packages/shared-crypto/package.json packages/shared-crypto/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/packages/shared-crypto/dist ./packages/shared-crypto/dist
COPY --from=build /app/packages/shared-types/dist ./packages/shared-types/dist

RUN pnpm prune --prod

USER node
EXPOSE 3000
CMD ["node", "apps/server/dist/index.js"]
