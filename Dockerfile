FROM node:22-slim AS site
WORKDIR /site
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

FROM python:3.13-slim
WORKDIR /plateia
# O modelo de voz não cabe no plano gratuito: aqui a voz vem de VOZ_URL.
RUN pip install --no-cache-dir "psycopg[binary]>=3.2,<4"
COPY servidor.py ./
COPY nucleo ./nucleo
COPY api ./api
COPY --from=site /site/dist ./dist
CMD ["python", "-u", "servidor.py"]
