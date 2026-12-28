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

**Settings → About** shows the build ID of the app loaded in your browser, including when you are offline. Compare it with the `sha-…` tag alongside `latest` in the container registry. After an update, close all Grocio tabs and installed app windows, then reopen Grocio online so the new service worker can take over.

Local Go builds use the checkout's commit and append `-dirty` when the working tree has changes. For a local Docker build from a clean checkout, pass `--build-arg GROCIO_REVISION="$(git rev-parse HEAD)"` to include the commit. Builds without revision metadata show **Unknown**.

Open [localhost:8070](http://localhost:8070) or [127.0.0.1:8070](http://127.0.0.1:8070) on the Docker host. Compose binds the port to `127.0.0.1` by default, so direct access is limited to the host. Use `PORT` to change the host port.

For phones and other devices on the LAN, use HTTPS through a reverse proxy. Grocio requires a secure browser context to start, and the service worker that opens the app offline needs one as well. Browsers make an exception for HTTP on `localhost`. Changing `BIND_ADDRESS` affects which interface accepts connections. Grocio still requires HTTPS for LAN access. See [MDN's explanation of secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).

The container runs as UID/GID `10001:10001`, listens on **8070** and stores its database under `/data` in the named volume `grocio-data`. For a bind mount, grant that UID write access to the data directory. For network access, keep the container port reachable only by the reverse proxy.

Use a dedicated domain or subdomain at the root path. Terminate HTTPS at the reverse proxy. Preserve the Host header, overwrite `X-Forwarded-Proto` with `https` and disable buffering for `/api/events`. Support long-lived SSE requests with timeouts above 20 seconds. Do not cache API responses. The health endpoint is `GET /health`.

**Complete setup before allowing public access.** The first visitor who completes setup either sets a shared password (at least 12 characters) or chooses to continue without a password. Initially restrict access to yourself at the reverse proxy. No setup token or password environment variable is required.

### Unraid with Nginx Proxy Manager

Grocio's HTTPS error screen links directly to this guide.

If Grocio and Nginx Proxy Manager run on the same Unraid server, connect them to a shared Docker network. Nginx Proxy Manager can keep its existing LAN address on `br0` and reach Grocio by its service name on the additional network. If both containers already share a user-defined network with Docker DNS, use that network and skip the creation step. See the [Nginx Proxy Manager networking guide](https://nginxproxymanager.com/advanced-config/#best-practice-use-a-docker-network).

In the Unraid terminal, find the proxy's container name, then replace `NPM_CONTAINER_NAME` in the last command with that name.

```sh
docker ps --format 'table {{.Names}}\t{{.Networks}}'
docker network create --internal grocio-proxy
docker network connect grocio-proxy NPM_CONTAINER_NAME
```

Create `compose.override.yaml` next to Grocio's `compose.yaml`. Use the actual network name in the `name` field if you are reusing an existing network. Compose loads this override alongside the base file. See [Docker's Compose override documentation](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/).

```yaml
services:
  grocio:
    networks:
      - default
      - proxy

networks:
  proxy:
    external: true
    name: grocio-proxy
```

Run `docker compose up -d grocio` from the directory containing both files. If your Compose tool specifies files with `-f`, pass both `-f compose.yaml` and `-f compose.override.yaml`. Keep Grocio's host port on loopback. The proxy uses `grocio:8070` inside Docker. If Unraid recreates the proxy container during an update, reconnect it to `grocio-proxy`. If the proxy is managed with Compose, declare the external network alongside the proxy's existing networks to retain the connection when it is recreated.

Create a local DNS record that resolves your chosen hostname to the **LAN IP of Nginx Proxy Manager**. If the proxy has its own `br0` IP, use that address. In **Hosts → Proxy Hosts**, add an entry with these settings.

| Field | Value |
| --- | --- |
| Domain Names | The hostname from your local DNS, such as `grocio.lan.home.arpa` |
| Scheme | `http` |
| Forward Hostname / IP | `grocio` |
| Forward Port | `8070` |
| Cache Assets | Off |
| SSL | Select a trusted certificate for the hostname and enable **Force SSL** |

The phone connects to the proxy over HTTPS. The proxy forwards traffic to Grocio over HTTP on the shared Docker network and sets `X-Forwarded-Proto` for Grocio. If the proxy is also reachable from the internet, restrict this host to your LAN for a LAN-only installation. See the [Nginx Proxy Manager proxy configuration](https://github.com/NginxProxyManager/nginx-proxy-manager/blob/develop/docker/rootfs/etc/nginx/conf.d/include/proxy.conf).

#### Choose a certificate

- **A domain you own**. Use an existing trusted certificate that covers the hostname, or request a Let's Encrypt certificate in Nginx Proxy Manager using the DNS challenge. Point the hostname to the proxy with your local DNS. DNS-01 validates ownership through your public DNS provider and allows Grocio to stay on the LAN without router port forwarding. See [Let's Encrypt's DNS-01 documentation](https://letsencrypt.org/docs/challenge-types/#dns-01-challenge).
- **A local `home.arpa` name**. Let's Encrypt rejects this special-use domain with `forbidden by policy`. Use a certificate issued by a local CA. For example, run the following on a computer with [mkcert installed](https://github.com/FiloSottile/mkcert#installation).

  ```sh
  mkcert -install
  mkcert -cert-file grocio.pem -key-file grocio-key.pem grocio.lan.home.arpa
  mkcert -CAROOT
  ```

  In Nginx Proxy Manager, add a **Custom** certificate using `grocio.pem` and `grocio-key.pem`, then select it for the proxy host. Install and trust the public `rootCA.pem` from the directory printed by `mkcert -CAROOT` on each device that uses Grocio. Keep `rootCA-key.pem` private on the computer that created it. On iOS, enable full trust for the installed root under **Settings → General → About → Certificate Trust Settings**. See [mkcert's mobile instructions](https://github.com/FiloSottile/mkcert#mobile-devices) and [Apple's certificate trust guide](https://support.apple.com/en-us/102390).

On your phone, open the HTTPS address and confirm that the browser trusts the certificate. Finish setup and wait for **Offline ready**. To verify offline access, turn on airplane mode, make sure Wi-Fi is off, and reopen Grocio at the same address.

### Troubleshoot Docker and HTTPS

Run these checks in the directory containing the Compose file on the Docker host. If you changed `PORT` or `BIND_ADDRESS`, use the published host port and address in the `curl` command.

```sh
docker compose ps -a grocio
docker compose logs --tail=80 grocio
curl -i --max-time 5 http://127.0.0.1:8070/health
```

| Symptom | What to check |
| --- | --- |
| `/health` returns `200 OK` with `ok` on the host | Grocio is running. The default loopback binding explains why the host's LAN IP and port are unreachable from another device. Use the HTTPS proxy address. |
| Container is restarting or exited | Read the startup error in the logs. With a bind mount, `permission denied` or `unable to open database file` can mean UID/GID `10001:10001` needs write access to `/data`. |
| No container was created | Check the output of `docker compose up -d` for an image pull error or a port conflict. |
| Proxy returns `502 Bad Gateway` | Check that both containers are on the shared network and that the proxy forwards to `http://grocio:8070`. |
| The page loads but `/api/status` returns `403` with `"error":"https"` | Open the HTTPS address and check that the proxy sends `X-Forwarded-Proto: https` to Grocio. |
| Certbot reports `forbidden by policy` for a `home.arpa` name | Use a local CA certificate for that name or change to a hostname under a domain you own. |

### Access and recovery

When a password is set, sign in with the shared password. Sessions expire after 30 days. You can set, change, or remove the password in Settings. Setting or changing the password invalidates existing sessions; changing or removing it requires the current password. To recover access, run the following command on the Docker host.

```sh
docker compose exec grocio /grocio recover
```

Select **Forgot your password?** and enter the single-use key within ten minutes. Set a new password in the app, then sign in again. Generating a new key replaces the previous one.

For optional proxy authentication, explicitly set `GROCIO_AUTH=proxy` and set `GROCIO_PROXY_SECRET` to a random secret of at least 32 characters. Authenticate every request at the proxy, remove any client-supplied `X-Grocio-Proxy` header and inject that secret as `X-Grocio-Proxy` upstream. Never send the secret to the browser. The proxy controls session duration and sign-out. Restrict direct access to the container. In this mode Grocio skips its own password screen.

## Shopping

- New households start with an empty list and 459 products across 20 categories, including produce, dairy, bakery, meat and fish, chilled deli, frozen food, pantry staples, spices and sauces, baking, breakfast, snacks, coffee and tea, drinks, household, personal care, health, baby, pets and home and garden. The previous browser-only data is left untouched. There is no automatic migration.
- Focus the search field for quick picks or type in any bundled language. Suggestions appear in a single row above the field. Swipe sideways or use the desktop arrows to see more. The shopping list scrolls separately, even with the phone keyboard open.
- Tap a suggestion or select one with the up and down arrow keys and press Enter to add one default unit. With no selection, Enter adds an exact match or a free-text item. You can save free-text items to the catalog later.
- The added item or updated quantity scrolls into view and the field stays focused for the next item. Press Escape to dismiss suggestions.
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
