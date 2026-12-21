# The "front" image of the previous deployment. Its hashed assets are carried over (see the "front" stage).
ARG PREVIOUS_FRONT_IMAGE=alpine:3.24


# protobuf build
FROM --platform=$BUILDPLATFORM node:24-trixie-slim AS proto-builder
WORKDIR /usr/src
COPY messages/package-lock.json messages/package.json ./
RUN npm ci
COPY messages .
COPY libs ./../libs
RUN npm run tag-version && npm run ts-proto

# typescript build
FROM --platform=$BUILDPLATFORM node:24-trixie-slim AS builder
ARG NODE_OPTIONS="--max-old-space-size=16384"
WORKDIR /usr/src
RUN apt-get update && apt-get install -y git
COPY package.json package-lock.json ./
# The root postinstall applies the patches during npm ci. Keep them in the build
# context to fix Phaser GPU layers and preserve Matrix compatibility-session renewal.
# The explicit check below also fails the build if a required patch cannot be applied.
COPY patches ./patches
COPY play/package.json play/package.json
COPY play/packages/iframe-api-typings/package.json play/packages/iframe-api-typings/package.json
COPY libs/messages/package.json libs/messages/package.json
COPY libs/map-editor/package.json libs/map-editor/package.json
COPY libs/math-utils/package.json libs/math-utils/package.json
COPY libs/tailwind/package.json libs/tailwind/package.json
COPY libs/store-utils/package.json libs/store-utils/package.json
COPY libs/shared-utils/package.json libs/shared-utils/package.json
COPY libs/desktop-api/package.json libs/desktop-api/package.json
RUN npm ci --workspace=workadventure-play --workspace=@workadventure/iframe-api-typings... && \
    npx --no-install patch-package --error-on-fail
COPY libs ./libs
COPY --from=proto-builder /usr/libs/messages/src ./libs/messages/src
COPY play ./play
COPY --from=proto-builder /usr/src/generated play/src/messages/generated
ENV NODE_ENV=production
RUN export NODE_OPTIONS="$NODE_OPTIONS" && \
    cd play && \
    npm run typesafe-i18n && \
    npm run build-iframe-api && \
    npm run build

# The front files with a Brotli 11 copy (.br) of each text file, for nginx's brotli_static. Built on the build
# platform: Brotli 11 is slow, and far slower under emulation. A copy keeps the original's modification time, so the
# 60-day cleanup of the "front" stage removes both together.
FROM builder AS front-files
RUN apt-get update && apt-get install -y --no-install-recommends brotli && \
    find play/dist/public -type f -size +1k \( -name '*.js' -o -name '*.mjs' -o -name '*.css' -o -name '*.json' \
        -o -name '*.svg' -o -name '*.wasm' -o -name '*.html' -o -name '*.webmanifest' \) -print0 | \
    xargs -0 -n 1 -P "$(nproc)" brotli -q 11 -k

# Previous front image: only its /usr/share/nginx/html/assets folder is used.
FROM ${PREVIOUS_FRONT_IMAGE} AS previous-front
RUN mkdir -p /usr/share/nginx/html/assets

# "front" image: the static files, served by nginx (build with --target front).
# It keeps the hashed files of the previous deployments for 60 days, so that pages rendered with an older
# index.html (open tabs, a rollout in progress, a CDN miss) can still load their chunks.
# Alpine's nginx rather than the official image: nginx.org publishes no Brotli module, Alpine does.
FROM alpine:3.24 AS front
RUN apk add --no-cache nginx nginx-mod-http-brotli && \
    ln -sf /dev/stdout /var/log/nginx/access.log && \
    ln -sf /dev/stderr /var/log/nginx/error.log
COPY --from=previous-front /usr/share/nginx/html/assets /usr/share/nginx/html/assets
COPY --from=front-files /usr/src/play/dist/public /usr/share/nginx/html
RUN find /usr/share/nginx/html/assets -type f -mtime +60 -delete
COPY play/nginx-front.conf /etc/nginx/http.d/default.conf
EXPOSE 80
STOPSIGNAL SIGQUIT
HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/index.html || exit 1
CMD ["nginx", "-g", "daemon off;"]

# final production image (the default target)
FROM node:24-trixie-slim
EXPOSE 3000
WORKDIR /usr/src
RUN apt-get update && apt-get install -y git curl
COPY package.json package-lock.json ./
COPY play/package.json play/package.json
COPY play/packages/iframe-api-typings/package.json play/packages/iframe-api-typings/package.json
COPY libs/messages/package.json libs/messages/package.json
COPY libs/map-editor/package.json libs/map-editor/package.json
COPY libs/math-utils/package.json libs/math-utils/package.json
COPY libs/tailwind/package.json libs/tailwind/package.json
COPY libs/store-utils/package.json libs/store-utils/package.json
COPY libs/shared-utils/package.json libs/shared-utils/package.json
COPY libs/desktop-api/package.json libs/desktop-api/package.json
ENV NODE_ENV=production
ENV UWS_HTTP_MAX_HEADERS_SIZE=16384
# Reuse verified package tarballs from the native builder without copying its
# architecture-specific node_modules or retaining the npm cache in the image.
# The writable bind is discarded after this RUN; npm still installs for TARGETPLATFORM.
RUN --mount=type=bind,from=builder,source=/root/.npm/_cacache,target=/root/.npm/_cacache,rw \
    npm ci --prefer-offline --omit=dev --workspace workadventure-play
COPY --from=builder /usr/src/libs /usr/src/libs
COPY --from=builder --chown=node:node /usr/src/play /usr/src/play
# useful for profiling (with --prof) because it write a file in current directory
RUN chown -R node:node /usr/src/play
WORKDIR /usr/src/play

HEALTHCHECK --interval=10s --timeout=7s --start-period=10s --retries=15 CMD curl -f http://localhost:3000/ping || exit 1

USER node
CMD ["npm", "run", "start"]
