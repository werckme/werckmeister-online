# Backend: express api.
# On start the preset/template indices are written to MongoDB, then the api starts.

FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
# dotenv is a dev dependency but required by the code, so dev deps are installed too
RUN npm ci
COPY . .
ENV PORT=1337
EXPOSE 1337
USER node
CMD ["sh", "-c", "node updateIndices.js && node index.js"]
