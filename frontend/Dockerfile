FROM node:24-alpine AS dependencies
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_BASE_URL=/api
COPY package*.json ./
RUN --mount=type=cache,id=study-grove-npm,target=/root/.npm,sharing=locked \
    npm ci --no-audit --no-fund --fetch-retries=4 --fetch-retry-mintimeout=3000 --fetch-retry-maxtimeout=30000 --maxsockets=8 \
    && chown node:node /app
USER node
# Keep the manifests used by npm ci. Only copy application inputs here.
COPY --chown=node:node next.config.ts tsconfig.json ./
COPY --chown=node:node src/ ./src/
COPY --chown=node:node public/ ./public/
RUN node -e "require('./package.json'); require('./package-lock.json'); require('next/package.json'); require('react/package.json'); require.resolve('next')" \
    && node node_modules/next/dist/bin/next --version \
    && test -s src/app/page.tsx && test -s next.config.ts && test -s tsconfig.json

FROM dependencies AS development
CMD ["npm","run","dev","--","--hostname","0.0.0.0"]

FROM dependencies AS build
ENV DOCKER_BUILD=1
RUN npm run build

FROM node:24-alpine AS production
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
CMD ["node","server.js"]
