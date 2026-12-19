package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"embed"
	"encoding/json"
	"fmt"
	"html"
	"mime"
	"net/http"
	"path"
	"runtime/debug"
	"strings"
	"time"
)

//go:embed web
var web embed.FS

// Docker release builds set this at link time because the build context omits .git.
var buildRevision string

func buildID() string {
	revision := buildRevision
	modified := false
	if revision == "" {
		if info, ok := debug.ReadBuildInfo(); ok {
			for _, setting := range info.Settings {
				switch setting.Key {
				case "vcs.revision":
					revision = setting.Value
				case "vcs.modified":
					modified = setting.Value == "true"
				}
			}
		}
	}
	if revision == "" {
		return ""
	}
	id := "sha-" + revision[:min(len(revision), 7)]
	if modified {
		id += "-dirty"
	}
	return id
}

// Version the service worker with the entire shell and compress it once per process.
func assets() http.Handler {
	files, _ := web.ReadDir("web")
	hash := sha256.New()
	data := make(map[string][]byte)
	add := func(name string, content []byte) {
		fmt.Fprintf(hash, "%s:%d:", name, len(content))
		hash.Write(content)
		data["/"+name] = content
	}
	for _, file := range files {
		if file.IsDir() {
			continue
		}
		content, _ := web.ReadFile("web/" + file.Name())
		if file.Name() == "index.html" {
			content = bytes.ReplaceAll(content, []byte("__BUILD_ID__"), []byte(html.EscapeString(buildID())))
		}
		add(file.Name(), content)
	}
	// All languages are searchable offline. Ship them as one cacheable module.
	bundle, _ := json.Marshal(locales)
	add("locales.js", append([]byte("export default "), bundle...))
	version := fmt.Appendf(nil, "%x", hash.Sum(nil))
	data["/sw.js"] = bytes.ReplaceAll(data["/sw.js"], []byte("__HASH__"), version)
	compressed := make(map[string][]byte)
	for name, content := range data {
		var buf bytes.Buffer
		writer := gzip.NewWriter(&buf)
		writer.Write(content)
		writer.Close()
		compressed[name] = buf.Bytes()
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := r.URL.Path
		if name == "/" {
			name = "/index.html"
		}
		content, ok := data[name]
		if !ok {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Vary", "Accept-Encoding")
		mimeType := mime.TypeByExtension(path.Ext(name))
		if name == "/manifest.webmanifest" {
			mimeType = "application/manifest+json"
		}
		w.Header().Set("Content-Type", mimeType)
		for _, coding := range strings.Split(r.Header.Get("Accept-Encoding"), ",") {
			if strings.TrimSpace(coding) == "gzip" {
				content = compressed[name]
				w.Header().Set("Content-Encoding", "gzip")
				break
			}
		}
		http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(content))
	})
}
