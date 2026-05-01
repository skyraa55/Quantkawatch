FROM node:20.19-alpine AS build
WORKDIR /app

ARG VITE_QZ_API_BASE=http://localhost:8080
ARG VITE_QZ_ADMIN_API_KEY=
ENV VITE_QZ_API_BASE=$VITE_QZ_API_BASE
ENV VITE_QZ_ADMIN_API_KEY=$VITE_QZ_ADMIN_API_KEY

COPY apps/control-plane-ui-next/controlpanel_quantkawach/frontend/package*.json ./
RUN npm ci

COPY apps/control-plane-ui-next/controlpanel_quantkawach/frontend .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY --from=build /app/dist /usr/share/nginx/html
COPY apps/control-plane-ui-next/controlpanel_quantkawach/frontend/nginx/default.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
