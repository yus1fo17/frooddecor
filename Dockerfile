FROM node:22-alpine
WORKDIR /app
COPY package.json server.js catalog.js ./
COPY public ./public
COPY tools ./tools
ENV PORT=3000 NODE_ENV=production
EXPOSE 3000
# data/ (baza, sifarişlər) və public/uploads volume-da saxlanılır
CMD ["node", "server.js"]
