FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
RUN npm pkg delete devDependencies && npm install --omit=dev --no-audit --no-fund
COPY server.mjs ./
COPY lib ./lib
COPY public ./public
ENV HOST=0.0.0.0
EXPOSE 8080
CMD ["node", "server.mjs"]
