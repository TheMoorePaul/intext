# InText in a container, for Docker or Podman. Two versions, both built from this source:
#
#   The server version (the default): one writer's InText with Binders kept on the server, in the /data volume. docs/SERVER.md
#     docker build -t intext .                     podman build --format docker -t intext .
#     then see compose.yaml, or: docker run -d -p 8080:8080 -e INTEXT_PASSWORD=... -v intext-data:/data intext
#
#   The plain web app: static files on nginx, Binders kept in each writer's browser. docs/SELF-HOSTING.md
#     docker build --target web -t intext-web .
#
# (podman: --format docker keeps the HEALTHCHECK, which the plain OCI image format leaves out)

FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- the plain web app ---
FROM nginx:1.27-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/security-headers.conf /etc/nginx/intext/security-headers.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 8080

# --- the server version (last, so it is what a plain build makes) ---
FROM node:22-alpine AS server
WORKDIR /app
COPY --from=build /src/dist ./dist
COPY server ./server
COPY deploy/security-headers.conf ./deploy/security-headers.conf
COPY package.json ./
# Binders live in /data. It belongs to the image's unprivileged "node" user, and the server runs as that user, never as root.
RUN mkdir -p /data && chown node:node /data
USER node
ENV INTEXT_DATA=/data PORT=8080 NODE_ENV=production
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server/server.mjs"]
