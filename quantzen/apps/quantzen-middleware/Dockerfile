FROM node:20.19-alpine AS build
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/quantzen-middleware/package.json apps/quantzen-middleware/package.json
COPY packages/quantzen-core/package.json packages/quantzen-core/package.json
RUN pnpm install --frozen-lockfile

COPY apps/quantzen-middleware apps/quantzen-middleware
COPY packages/quantzen-core packages/quantzen-core
RUN pnpm --filter @quantzen/core build && pnpm --filter @quantzen/middleware build
COPY scripts/fix-esm-imports.mjs scripts/fix-esm-imports.mjs
RUN node scripts/fix-esm-imports.mjs /app/packages/quantzen-core/dist /app/apps/quantzen-middleware/dist

FROM node:20.19-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/quantzen-middleware/package.json apps/quantzen-middleware/package.json
COPY packages/quantzen-core/package.json packages/quantzen-core/package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/quantzen-middleware/node_modules ./apps/quantzen-middleware/node_modules
COPY --from=build /app/packages/quantzen-core/node_modules ./packages/quantzen-core/node_modules
COPY --from=build /app/apps/quantzen-middleware/dist ./apps/quantzen-middleware/dist
COPY --from=build /app/packages/quantzen-core/dist ./packages/quantzen-core/dist

USER node
EXPOSE 4001
CMD ["node", "apps/quantzen-middleware/dist/index.js"]
