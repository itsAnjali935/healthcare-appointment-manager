FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production --ignore-scripts
COPY . .
RUN npx prisma generate
RUN chmod +x docker-entrypoint.sh
EXPOSE 5000
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
