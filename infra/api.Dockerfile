FROM oven/bun:1.4.3 AS deps

WORKDIR /app

COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/config/package.json packages/config/package.json

RUN bun install --frozen-lockfile

FROM deps AS migrate

COPY packages packages
COPY apps/api apps/api

WORKDIR /app/apps/api

ENV NODE_ENV=production
CMD ["bun", "run", "db:migrate"]

FROM oven/bun:1.4.3 AS runtime

WORKDIR /app

COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/config/package.json packages/config/package.json

RUN bun install --frozen-lockfile --production

COPY packages packages
COPY apps/api apps/api

RUN groupadd --system --gid 10001 app \
  && useradd --uid 10001 --gid app --home-dir /app --shell /usr/sbin/nologin app \
  && mkdir -p /data/uploads \
  && chown -R app:app /app /data/uploads

WORKDIR /app/apps/api

ENV NODE_ENV=production
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "const response = await fetch('http://127.0.0.1:3000/healthz'); process.exit(response.ok ? 0 : 1);"]

USER app

CMD ["bun", "src/server.ts"]
