FROM node:22-alpine AS base

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .

ARG API_BACKEND_URL=http://api:8000

ENV API_BACKEND_URL=${API_BACKEND_URL} \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
