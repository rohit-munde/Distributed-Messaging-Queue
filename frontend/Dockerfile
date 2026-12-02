FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_DEFAULT_MODE=mock
ARG VITE_ORDER_URL=/backend/order
ARG VITE_BROKER_URL=/backend/broker
ARG VITE_INVENTORY_URL=/backend/inventory
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
