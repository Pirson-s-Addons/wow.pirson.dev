# Production dependencies only, in their own stage so the layer is reused while package-lock.json is unchanged.
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Fonts are copied into dist at build time; the server never loads them.
RUN npm ci --omit=dev && rm -rf node_modules/@fontsource

FROM node:24-slim AS build
WORKDIR /app
# The build reads the published guides and blog posts from the database (src/content.config.ts).
# Only this stage sees it: the final image keeps no build arguments.
ARG DATABASE_URL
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
# Coolify waits for this before sending traffic to the new container and stopping the old one: deploys without downtime.
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:4321/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "dist/server/entry.mjs"]
