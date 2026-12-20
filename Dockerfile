FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm test && npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY server.ts usage.ts package.json ./
COPY data/service-usage.json ./data/
USER node
EXPOSE 5173
CMD ["node", "server.ts"]
