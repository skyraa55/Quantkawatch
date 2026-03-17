FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/shared-crypto/package.json packages/shared-crypto/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
RUN pnpm install --frozen-lockfile=false
COPY . .
RUN pnpm --filter @quantzen/server build
EXPOSE 3000
CMD ["node", "apps/server/dist/index.js"]
