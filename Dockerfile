# syntax=docker/dockerfile:1

# The web app as a production container. The image carries no settings:
# every one, the API's address included, is an environment variable given
# when the container starts (see .env.example). One image serves any
# environment.

# Pinned by digest so a rebuild gets the same Node. Node 24, as in CI.
ARG NODE_IMAGE=node:24.23-alpine3.25@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54

FROM ${NODE_IMAGE} AS dependencies
WORKDIR /app
# .npmrc too: it carries the rule on new releases.
COPY package.json package-lock.json .npmrc ./
RUN npm ci

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 STANDALONE_BUILD=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM ${NODE_IMAGE} AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
# Docker sets HOSTNAME to the container's id, and the server would listen
# on that name only.
ENV HOSTNAME=0.0.0.0

# The standalone output holds the server and only the packages it uses;
# static files and public/ are copied beside it, where it serves them from.
# Owned by root, so the app cannot rewrite its own code; only its cache is
# its own.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
RUN mkdir -p .next/cache && chown node:node .next/cache

USER node
EXPOSE 3000
CMD ["node", "server.js"]
