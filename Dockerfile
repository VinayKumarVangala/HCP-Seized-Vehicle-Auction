# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig*.json vite.config.ts index.html ./
COPY src ./src
COPY public ./public

# VITE_API_URL is set to /api so the browser sends requests to the same host
# that served the page — nginx then proxies them to the backend container.
# This means the app works from any LAN IP without rebuilding.
ARG VITE_API_URL=/api
ARG VITE_ENABLE_MOCK_API=false

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_ENABLE_MOCK_API=$VITE_ENABLE_MOCK_API

RUN npm run build

# ── Production stage (nginx) ──────────────────────────────────────────────────
FROM nginx:1.27-alpine AS production

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost/index.html || exit 1

CMD ["nginx", "-g", "daemon off;"]
