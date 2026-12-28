# Stage 1: Build embedded dark-mode dashboard
FROM node:22-alpine AS web-builder
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

# Stage 2: Build static CGO-free Go binary
FROM golang:1.26-alpine AS go-builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ ./cmd/
COPY internal/ ./internal/
COPY web/embed.go ./web/embed.go
COPY --from=web-builder /src/web/dist ./web/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/fusebox ./cmd/fusebox

# Stage 3: Minimal non-root runtime
FROM alpine:3.21
RUN apk add --no-cache ca-certificates wget \
    && addgroup -S fusebox && adduser -S -G fusebox -u 10001 fusebox \
    && mkdir -p /data && chown fusebox:fusebox /data
COPY --from=go-builder /out/fusebox /usr/local/bin/fusebox

USER fusebox
WORKDIR /data
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1

ENTRYPOINT ["/usr/local/bin/fusebox"]
CMD ["start", "-config", "/etc/fusebox/fusebox.yaml"]
