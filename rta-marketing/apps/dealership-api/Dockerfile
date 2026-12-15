FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY . .
RUN npm ci --include=dev --workspace=@rta/dealership-api --include-workspace-root=false
RUN npm run build --workspace=@rta/dealership-api

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=5000 \
    PUPPETEER_SKIP_DOWNLOAD=true
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libnss3 libatk1.0-0 libatk-bridge2.0-0 libx11-6 libxcomposite1 libxdamage1 libxext6 libxfixes3 libxrandr2 libgbm1 libasound2 libcups2 libpango-1.0-0 libcairo2 && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/apps ./apps
COPY --from=build /app/packages ./packages
RUN npm ci --omit=dev --workspace=@rta/dealership-api --include-workspace-root=false && npm cache clean --force
USER node
EXPOSE 5000
CMD ["node", "apps/dealership-api/dist/server.js"]
