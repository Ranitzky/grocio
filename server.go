package main

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"
)

func respond(w http.ResponseWriter, status int, data any) error {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	return json.NewEncoder(w).Encode(data)
}
func fail(w http.ResponseWriter, status int, code string) error {
	return respond(w, status, map[string]string{"error": code})
}
func decode(w http.ResponseWriter, r *http.Request, v any, size int64) error {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, size))
	dec.DisallowUnknownFields()
	if dec.Decode(v) != nil || dec.Decode(new(any)) != io.EOF {
		return errInvalid
	}
	return nil
}

func (a *app) operate(w http.ResponseWriter, r *http.Request) error {
	var op Operation
	if err := decode(w, r, &op, 16384); err != nil {
		return err
	}
	b, _ := json.Marshal(op)
	sum := digest(string(b))
	var previous []byte
	err := a.db.QueryRow("SELECT digest FROM receipts WHERE id=?", op.ID).Scan(&previous)
	if err == nil {
		if !bytes.Equal(previous, sum) {
			return errInvalid
		}
		return respond(w, 200, a.state)
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	h, err := a.state.apply(op)
	if err != nil {
		return err
	}
	if err = a.save(h, false, op.ID, sum); err != nil {
		return err
	}
	return respond(w, 200, a.state)
}
func (a *app) catalog(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Rev        int64      `json:"rev"`
		Categories []Category `json:"categories"`
		Products   []Product  `json:"products"`
	}
	if err := decode(w, r, &in, 10<<20); err != nil {
		return err
	}
	if in.Rev != a.state.Rev {
		return errConflict
	}
	h := Household{in.Categories, in.Products, a.state.Items}
	h.eachLabel((*Label).restoreBuiltin)
	if err := a.save(h, false, "", nil); err != nil {
		return err
	}
	return respond(w, 200, a.state)
}

func (a *app) dispatch(w http.ResponseWriter, r *http.Request) error {
	signed, err := a.session(r)
	if err != nil {
		return err
	}
	if a.proxySecret != "" && !signed {
		return fail(w, 403, "proxy")
	}
	switch r.Method + " " + r.URL.Path {
	case "GET /api/status", "POST /api/login", "POST /api/logout", "POST /api/setup", "POST /api/change", "POST /api/remove", "POST /api/recover":
		return a.auth(w, r, signed)
	}
	if !signed {
		return fail(w, 401, "login")
	}
	switch r.Method + " " + r.URL.Path {
	case "GET /api/state":
		return respond(w, 200, a.state)
	case "GET /api/export":
		w.Header().Set("Content-Disposition", "attachment; filename=grocio.json")
		return respond(w, 200, a.state.export())
	case "POST /api/edit":
		return a.operate(w, r)
	case "POST /api/catalog":
		return a.catalog(w, r)
	case "POST /api/preview", "POST /api/import":
		return a.transfer(w, r)
	}
	return fail(w, 404, "missing")
}

func (a *app) events(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("X-Accel-Buffering", "no")
	rc := http.NewResponseController(w)
	started := false
	authNotice := false
	for {
		a.mu.Lock()
		signed, err := a.session(r)
		rev, changed, auth := a.state.Rev, a.changed, a.authChanged
		a.mu.Unlock()
		if err != nil || !signed {
			if started {
				fmt.Fprint(w, "event: expired\ndata: logout\n\n")
				rc.Flush()
			} else {
				fail(w, 401, "login")
			}
			return
		}
		started = true
		rc.SetWriteDeadline(time.Now().Add(35 * time.Second))
		if authNotice {
			authNotice = false
			if _, err = fmt.Fprint(w, "event: auth\ndata: update\n\n"); err != nil || rc.Flush() != nil {
				return
			}
		}
		if _, err = fmt.Fprintf(w, "data: %d\n\n", rev); err != nil || rc.Flush() != nil {
			return
		}
		select {
		case <-r.Context().Done():
			return
		case <-changed:
		case <-auth:
			authNotice = true
		case <-time.After(20 * time.Second):
		}
	}
}

// Keep slow uploads and downloads outside the critical section.
type output struct {
	bytes.Buffer
	header http.Header
	status int
}

func (o *output) Header() http.Header    { return o.header }
func (o *output) WriteHeader(status int) { o.status = status }

func secureRequest(r *http.Request) bool {
	return r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https"
}

func loopbackHost(host string) bool {
	if name, _, err := net.SplitHostPort(host); err == nil {
		host = name
	}
	return strings.EqualFold(host, "localhost") || net.ParseIP(strings.Trim(host, "[]")).IsLoopback()
}

func (a *app) api(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !secureRequest(r) && !(a.localHTTP && loopbackHost(r.Host)) {
		fail(w, 403, "https")
		return
	}
	if r.Method == "GET" && r.URL.Path == "/api/events" {
		a.events(w, r)
		return
	}
	if r.Method != "GET" {
		if r.Method != "POST" || r.Header.Get("X-Grocio") != "1" || r.Header.Get("Content-Type") != "application/json" {
			fail(w, 403, "forbidden")
			return
		}
		limit := int64(16384)
		switch r.URL.Path {
		case "/api/preview", "/api/import", "/api/catalog":
			limit = 12 << 20
		}
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
		if err != nil {
			fail(w, 413, "invalid")
			return
		}
		r.Body = io.NopCloser(bytes.NewReader(b))
	}
	out := &output{header: w.Header(), status: 200}
	a.handleRequest(out, r)
	w.WriteHeader(out.status)
	w.Write(out.Bytes())
}

func (a *app) handleRequest(out *output, r *http.Request) {
	a.mu.Lock()
	defer a.mu.Unlock()
	err := a.dispatch(out, r)
	switch {
	case errors.Is(err, errConflict):
		respond(out, 409, map[string]any{"error": "conflict", "state": a.state})
	case errors.Is(err, errInvalid):
		fail(out, 400, "invalid")
	case err != nil:
		log.Printf("API error: %v", err)
		fail(out, 500, "failure")
	}

}

func (a *app) handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/", a.api)
	mux.HandleFunc("POST /api/", a.api)
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })
	mux.Handle("GET /", assets())
	guarded := http.NewCrossOriginProtection().Handler(mux)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		guarded.ServeHTTP(w, r)
	})
}

func main() {
	dir := os.Getenv("GROCIO_DATA")
	if dir == "" {
		dir = "data"
	}
	if len(os.Args) > 1 {
		if len(os.Args) != 2 || os.Args[1] != "recover" {
			log.Fatal("usage: grocio [recover]")
		}
		key, err := recoveryKey(dir)
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println("Single-use recovery key (valid for 10 minutes):", key)
		return
	}
	a, err := openApp(dir)
	if err != nil {
		log.Fatal(err)
	}
	defer a.db.Close()
	switch os.Getenv("GROCIO_AUTH") {
	case "", "password":
	case "proxy":
		a.proxySecret = os.Getenv("GROCIO_PROXY_SECRET")
		if len(a.proxySecret) < 32 {
			log.Fatal("proxy mode requires GROCIO_PROXY_SECRET of at least 32 characters")
		}
	default:
		log.Fatal("unknown GROCIO_AUTH")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8070"
	}
	addr := ":" + port
	local := os.Getenv("GROCIO_LOCAL") == "1"
	if local {
		addr = "127.0.0.1" + addr
	}
	// Docker forwards the loopback-bound host port to the container's network interface.
	a.localHTTP = local || net.ParseIP(os.Getenv("GROCIO_PUBLISHED_ADDRESS")).IsLoopback()
	srv := &http.Server{Addr: addr, Handler: a.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32768}
	listener, err := net.Listen("tcp", addr)
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("Grocio listening on %s", listener.Addr())
	log.Fatal(srv.Serve(listener))
}
