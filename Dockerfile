# syntax=docker/dockerfile:1.7
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production PORT=4000
WORKDIR /app
COPY --from=build /src/dist/slideshift-frontend ./dist/slideshift-frontend
USER node
EXPOSE 4000
CMD ["node", "dist/slideshift-frontend/server/server.mjs"]
