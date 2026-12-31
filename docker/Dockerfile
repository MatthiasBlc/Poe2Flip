# syntax=docker/dockerfile:1
# Image de production : l'API, l'import horaire et l'interface compilée dans un seul conteneur.
# Contexte de build : la racine du dépôt.
FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

FROM base AS deps
RUN npm ci --omit=dev

FROM node:22-alpine
WORKDIR /app
ARG VERSION=dev
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 APP_VERSION=$VERSION
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
# Le serveur partage quelques listes d'objets avec l'interface.
COPY src/lib ./src/lib
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8787
CMD ["node", "--import", "tsx", "server/main.ts"]
