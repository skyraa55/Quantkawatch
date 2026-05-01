FROM node:20.19-alpine AS build
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/payment-service/package.json apps/payment-service/package.json
RUN pnpm install --frozen-lockfile

COPY apps/payment-service apps/payment-service
RUN pnpm --filter @quantzen/payment-service build
COPY scripts/fix-esm-imports.mjs scripts/fix-esm-imports.mjs
RUN node scripts/fix-esm-imports.mjs /app/apps/payment-service/dist

FROM node:20.19-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/payment-service/package.json apps/payment-service/package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/payment-service/node_modules ./apps/payment-service/node_modules
COPY --from=build /app/apps/payment-service/dist ./apps/payment-service/dist

USER node
EXPOSE 4010
CMD ["node", "apps/payment-service/dist/index.js"]
