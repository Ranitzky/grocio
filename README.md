# Grocio

Grocio is a self-hosted shopping list for one household. Use localhost on the Docker host or open the same HTTPS address on each phone. Everyone shares the list, products and category order. There are no personal accounts, device registrations or external services.

The Go server embeds HTML, CSS, JavaScript modules, icons and the service worker. It uses SQLite through `mattn/go-sqlite3`. Node.js is only needed for Playwright. There is no frontend build.

## Run with Docker

Run the prebuilt public image from the GitHub Container Registry (multi-arch `linux/amd64` and `linux/arm64`, no login required) with Docker Compose. Compose pulls the image if it is missing:

```sh
docker compose up -d
```

To update to the latest build, pull it explicitly and recreate the container:

```sh
docker compose pull
docker compose up -d
```

Builds from `main` and stable releases update `latest`. Every build publishes a `sha-<short-commit>` tag for the exact commit, and release tags such as `v1.2.3` also publish `1.2.3` and `1.2`. Pin a published version with `GROCIO_VERSION=1.2.3` or `GROCIO_VERSION=sha-xxxxxxx`, for example in `.env`. If a pull returns `manifest unknown`, check the publish workflow and use a tag listed in its build output. To build the image from this checkout instead, run `docker build -t grocio:local .` and point `image:` in `compose.yaml` at that local tag.

Open [localhost:8070](http://localhost:8070) or [127.0.0.1:8070](http://127.0.0.1:8070) on the Docker host. Compose publishes the port on `127.0.0.1` by default, which allows local HTTP access. Use `PORT` to change the host port. Use HTTPS through a reverse proxy when accessing Grocio from other devices or via a domain name. A non-loopback `BIND_ADDRESS` also requires HTTPS.

The container runs as UID/GID `10001:10001`, listens on **8070** and stores its database under `/data` in the named volume `grocio-data`. For a bind mount, grant that UID write access to the data directory. For network access, keep the container port reachable only by the reverse proxy.

Use a dedicated domain or subdomain at the root path. Terminate HTTPS at the reverse proxy. Preserve the Host header, overwrite `X-Forwarded-Proto` with `https` and disable buffering for `/api/events`. Support long-lived SSE requests with timeouts above 20 seconds. Do not cache API responses. The health endpoint is `GET /health`.

**Complete setup before allowing public access.** The first visitor who completes setup either sets a shared password (at least 12 characters) or chooses to continue without a password. Initially restrict access to yourself at the reverse proxy. No setup token or password environment variable is required.

### Access and recovery

When a password is set, sign in with the shared password. Sessions expire after 30 days. You can set, change, or remove the password in Settings. Setting or changing the password invalidates existing sessions; changing or removing it requires the current password. To recover access, run the following command on the Docker host.

```sh
docker compose exec grocio /grocio recover
```

Select **Forgot your password?** and enter the single-use key within ten minutes. Set a new password in the app, then sign in again. Generating a new key replaces the previous one.

For optional proxy authentication, explicitly set `GROCIO_AUTH=proxy` and set `GROCIO_PROXY_SECRET` to a random secret of at least 32 characters. Authenticate every request at the proxy, remove any client-supplied `X-Grocio-Proxy` header and inject that secret as `X-Grocio-Proxy` upstream. Never send the secret to the browser. The proxy controls session duration and sign-out. Restrict direct access to the container. In this mode Grocio skips its own password screen.

## Shopping

- New households start with an empty list and 187 products across 13 categories, including groceries, drinks, frozen food, household supplies, personal care, baby supplies and pet supplies. The previous browser-only data is left untouched. There is no automatic migration.
- Search in any bundled language, regardless of the display language. Tap a suggestion to add one default unit. Press Enter to add an exact match or a free-text item. A free-text item can later be saved to the catalog.
- On phones, the search field stays close to the open keyboard. Scroll within the suggestions if the list is longer than the available space.
- Tap an item to check it off. Undo is available for six seconds, most recent first. Tap its quantity to edit or remove it. Pieces and packs are whole numbers. Weights and volumes accept up to three decimal places. Different units remain separate.
- Reorder categories in Settings to match the store. Hidden products and categories are excluded from suggestions. Existing open items remain on the list.
- English is the default. Choose German or English and a system, light or dark appearance per browser. New and renamed entries keep their names in every language.

### Offline and live updates

Open the app online once in each browser or installed web app. Wait for **Offline ready** before disconnecting. A service worker caches public assets. IndexedDB stores the household snapshot and queued edits. The app can be installed from the browser's home screen menu. Catalog management, import, export and account changes require connectivity.

While offline, add, edit, check off and undo items. Reopen the app to resume synchronization. The server sends revision notifications using Server-Sent Events. Retried operations have unique IDs. Conflicting edits are held for review per item while unrelated edits continue. Checking off the same unchanged item twice completes it once.

Use a trusted browser. A password change cannot erase a disconnected phone's local copy. When a session expires, sign in again to sync. Signing out clears the local shopping data after warning about pending edits. Clearing the browser's storage can lose unsent changes.

## Export and restore

**Settings → Export JSON** downloads the synchronized list and complete catalog, including hidden entries and category order. Passwords and sessions are excluded. Sync any pending changes first.

**Import JSON** accepts Grocio's `grocio/1` format. Review the counts and entries, optionally download the current state, then confirm. A changed server revision requires a new preview. The server applies the import in one transaction. Other browsers with old pending edits must review them before applying them to the new data.

- **Replace** restores the exported shopping data. Access, language and appearance are unchanged.
- **Merge** matches stable IDs and prompts for matching names with different IDs. The file supplies quantities for matching units, catalog defaults and order. Local-only entries remain. You can keep existing catalog details per entry.

For a full backup, stop the container with `docker compose stop grocio`, copy the complete contents of `/data` from the volume to secure backup storage, then run `docker compose start grocio`. To restore, stop Grocio, preserve a copy of the current volume, restore the complete backup into the volume with the same ownership, and restart. Full backups contain authentication data. Change the password after restoring if old sessions should no longer be valid.

## Development and verification

Use Go 1.26 or newer, CGO and a C compiler. Run the server directly with loopback-only HTTP for development.

```sh
GROCIO_LOCAL=1 go run .
```

Open [localhost:8070](http://localhost:8070). The default data directory outside Docker is `./data`. Override it with `GROCIO_DATA`. Restart after changing embedded assets. Close existing tabs to activate a newly installed service worker.

### Languages and the starter catalog

`catalog.json` defines the initial order, category icons and colors, product categories and default units. Keep IDs stable and unique across categories and products. They link existing shopping lists to the translated names.

To add a language, copy `web/locales/en.json` to `web/locales/<language-tag>.json` (for example, `fr.json`). Set `name` to the language's native name. Translate the values in `messages` and `catalog`, keeping the keys unchanged. Run `go test ./...` to check coverage and rebuild Grocio. The server discovers the files and bundles them into a single offline module. Language selection, search and import matching use the same translations.

New languages also apply to built-in entries in existing households. Changing the starter catalog only affects newly created households. Backups keep the `grocio/1` format.

### Checks

```sh
go test ./...
go test -race ./...
go vet ./...
npm ci
npx playwright install chromium webkit
npm run test:e2e
```

The browser tests use isolated Go processes and temporary SQLite databases. They cover mobile and desktop Chromium and WebKit. The performance test checks the compressed asset budget of 100 KiB and a 100 ms p95 target for search and checking off items with 1,000 products, 100 open items and delayed writes. Run it separately with `npm run test:perf -- --no-deps`. Measurements depend on the machine.

Every push to `main` and every `v*` tag builds and publishes the multi-arch image (Linux AMD64 and ARM64) at `ghcr.io/ranitzky/grocio` after the checks pass, with the tags described above. The workflow can also be started manually (Actions → Publish Docker Image). Running it on `main` updates `latest`, while running it on another branch publishes its `sha-…` tag. The workflow publishes with the built-in `GITHUB_TOKEN` (`packages: write`). Keep the GHCR package visibility set to Public to allow anonymous pulls.

## License

MIT. See LICENSE.
