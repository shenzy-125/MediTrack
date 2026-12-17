FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY db ./db

USER node
EXPOSE 3002
CMD ["sh", "-c", "npm run db:setup && exec node src/server.js"]
