# syntax=docker/dockerfile:1

FROM golang:1.25-alpine AS builder
WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY cmd ./cmd
COPY internal ./internal

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app

COPY --from=builder /out/server /app/server

ENV PORT=8080 \
    GIN_MODE=release \
    DB_FALLBACK_SQLITE=false

EXPOSE 8080
USER nonroot:nonroot

HEALTHCHECK --interval=15s --timeout=3s --start-period=15s --retries=3 \
    CMD ["/app/server", "--healthcheck"]

ENTRYPOINT ["/app/server"]
