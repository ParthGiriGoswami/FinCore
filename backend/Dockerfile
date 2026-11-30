FROM node:22-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm install --omit=dev
COPY backend/src ./src
RUN addgroup -S app && adduser -S app -G app
USER app
EXPOSE 4000
CMD ["node","src/server.js"]
