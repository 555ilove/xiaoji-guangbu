FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json ./
COPY src ./src

ENV NODE_ENV=production
ENV PORT=3080
ENV DB_PATH=/data/rizhi.sqlite
ENV UPLOAD_DIR=/data/uploads

RUN mkdir -p /data/uploads

EXPOSE 3080
VOLUME ["/data"]

CMD ["node", "src/server.js"]
