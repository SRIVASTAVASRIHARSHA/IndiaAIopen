FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir /data && chown node /data
COPY *.js brands.json ./
COPY public public
USER node
ENV PORT=3090 DB_PATH=/data/desk.sqlite
EXPOSE 3090
CMD ["npm", "start"]
