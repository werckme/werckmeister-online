# Frontend: Angular build served by nginx.
# nginx also proxies /api/ to the backend container (see nginx.conf.template).

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# URL of the website with the werckmeister pages (Showcase / Back To Mainpage links).
# Empty = same domain. Set in Coolify as environment variable WEBSITE_URL (see docker-compose.yml).
ARG WEBSITE_URL=""
RUN sed -i "s|websiteUrl: ''|websiteUrl: '${WEBSITE_URL}'|" src/environments/environment.docker.ts
RUN npx ng build --configuration production,docker

FROM nginx:1.27-alpine
# the nginx image fills in environment variables (SITE_UPSTREAM) at start
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/spa /usr/share/nginx/html
