# Grocio

Grocio is a local single-user shopping list app built with React and Vite.

It is designed to run well during development with `npm run dev` and to ship as a small Docker container for Unraid, home servers, and regular computers.

Current app version: `0.1.0`

## Important storage note

Grocio stores all list and catalog data in the browser `localStorage` of the device and browser currently in use.

- Hosting Grocio on a server makes the app reachable, but it does not add server-side persistence.
- Switching to another browser or device starts with a fresh local state.
- Clearing browser storage also removes the saved Grocio data for that browser.
- No Docker volume is required for version 1 because the container is intentionally stateless.

The app also shows this limitation in the UI so users do not confuse hosting with shared storage.

## Development

Requirements:

- Node.js 22
- npm

Install dependencies and start the Vite dev server:

```bash
npm ci
npm run dev
```

Run quality checks:

```bash
npm run check
npm test
```

## Docker

Grocio uses a multi-stage Docker build:

- Node builds the static Vite app.
- `nginx-unprivileged` serves the built files on port `8080`.

### Local image build

```bash
npm run docker:build
PORT=8080 npm run docker:run
```

Then open [http://localhost:8080](http://localhost:8080).

### Docker Compose

The repository includes a ready-to-run `compose.yaml`.

Default port mapping:

```bash
PORT=8080 docker compose up --build -d
```

The compose setup:

- builds the local `Dockerfile`
- exposes `${PORT:-8080}:8080`
- uses `restart: unless-stopped`

### Docker run

```bash
docker build -t grocio:local .
docker run --rm -p 8080:8080 grocio:local
```

## Reverse proxy and subpath setup

The production build uses relative asset paths so the same image can work both:

- at the site root like `https://grocio.example.com/`
- behind a subpath like `https://example.com/grocio/`

For subpath deployments, the recommended setup is prefix stripping in the reverse proxy.

Example idea:

- public URL: `/grocio/`
- proxy forwards `/grocio/*` to the Grocio container root `/`

TLS should be handled outside the container by your reverse proxy or host.

## Published image

The intended registry path is:

```text
ghcr.io/ranitzky/grocio
```

The package is currently meant for private testing.

- Publishing is manual through GitHub Actions.
- Test images are tagged as `sha-<commit>`.
- `latest` and version tags are intentionally reserved for a later public release phase.

If you want to run a private GHCR image, authenticate first:

```bash
echo "$GITHUB_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
docker run --rm -p 8080:8080 ghcr.io/ranitzky/grocio:sha-<commit>
```

## GitHub Actions publishing

The repository includes a manual image publishing workflow that:

- installs dependencies
- runs `npm run check`
- builds a multi-architecture image for `linux/amd64` and `linux/arm64`
- pushes a private test image to `ghcr.io/ranitzky/grocio`

You can trigger it from the GitHub Actions tab with the `Publish Docker Image` workflow.

## License

Grocio is licensed under the `MIT` License. See `LICENSE`.
