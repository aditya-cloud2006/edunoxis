# syntax=docker/dockerfile:1.7
# ---- build: install, generate Prisma client, compile TypeScript ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY . .
RUN npm ci --workspace=@school/api --include-workspace-root \
 && npm run prisma:generate -w @school/api \
 && npm run build -w @school/api

# ---- migrate: one-shot job (run BEFORE rolling out new API containers; never from inside the API process) ----
FROM builder AS migrate
WORKDIR /app/apps/api
ENV NODE_ENV=production
CMD ["npx", "prisma", "migrate", "deploy"]

# ---- runtime: small, non-root, no source ----
FROM node:22-alpine AS runner
WORKDIR /app/apps/api
ENV NODE_ENV=production
COPY --from=builder --chown=node:node /app/node_modules /app/node_modules
COPY --from=builder --chown=node:node /app/apps/api/dist ./dist
COPY --from=builder --chown=node:node /app/apps/api/package.json ./package.json
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]
