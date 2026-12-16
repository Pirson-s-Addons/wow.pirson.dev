# Production dependencies only, in their own stage so the layer is reused while package-lock.json is unchanged.
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Fonts are copied into dist at build time; the server never loads them.
RUN npm ci --omit=dev && rm -rf node_modules/@fontsource

FROM node:24-slim AS build
WORKDIR /app
# PUBLIC_* values are baked into the client bundle at build time.
ARG PUBLIC_KEYSTATIC_GITHUB_APP_SLUG
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Better Auth refuses to load without a secret; the real one only exists at runtime.
RUN BETTER_AUTH_SECRET=build-only-placeholder-not-used-at-runtime npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY package.json ./
COPY --from=deps /app/node_modules ./node_modules
# Server code reads these with fs at runtime (atlas data, addon screenshots).
COPY src/data ./src/data
COPY public ./public
COPY --from=build /app/dist ./dist
EXPOSE 4321
USER node
CMD ["node", "dist/server/entry.mjs"]
