FROM node:20.19-alpine AS build
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/control-plane-ui/package.json apps/control-plane-ui/package.json
RUN pnpm install --frozen-lockfile

COPY apps/control-plane-ui apps/control-plane-ui
RUN pnpm --filter @quantzen/control-plane-ui build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY --from=build /app/apps/control-plane-ui/dist /usr/share/nginx/html
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
