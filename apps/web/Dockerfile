FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/assistant-ui/package.json packages/assistant-ui/package.json
COPY apps/scraping-actor/package.json apps/scraping-actor/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/scraping-api/package.json apps/scraping-api/package.json
COPY apps/scraping-web/package.json apps/scraping-web/package.json
COPY apps/scraping-worker/package.json apps/scraping-worker/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/scrapers/package.json packages/scrapers/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --include=dev

COPY packages/assistant-ui packages/assistant-ui
COPY apps/web apps/web
ARG VITE_API_URL=http://localhost:5000/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build --workspace=@rta/dealership-web

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
