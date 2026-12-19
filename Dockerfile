FROM golang:1.26-alpine AS build
RUN apk add --no-cache gcc musl-dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go catalog.json ./
COPY web ./web
ARG GROCIO_REVISION
RUN CGO_ENABLED=1 go build -trimpath -tags sqlite_omit_load_extension \
      -ldflags="-s -w -linkmode external -extldflags -static -X main.buildRevision=${GROCIO_REVISION}" -o /grocio . && \
    mkdir -m 700 /data

FROM scratch
COPY --from=build /grocio /grocio
COPY --from=build --chown=10001:10001 /data /data
USER 10001:10001
ENV GROCIO_DATA=/data PORT=8070
EXPOSE 8070
ENTRYPOINT ["/grocio"]
