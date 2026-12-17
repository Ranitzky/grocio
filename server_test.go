package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func testServer(t *testing.T) (*app, string) {
	t.Helper()
	dir := t.TempDir()
	a, err := openApp(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { a.db.Close() })
	return a, dir
}
func call(t *testing.T, h http.Handler, path string, body any, cookie *http.Cookie, status int) *httptest.ResponseRecorder {
	t.Helper()
	b, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	method := "GET"
	if body != nil {
		method = "POST"
	}
	r := httptest.NewRequest(method, "https://grocio.test/api/"+path, bytes.NewReader(b))
	if cookie != nil {
		r.AddCookie(cookie)
	}
	r.Header.Set("X-Grocio", "1")
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != status {
		t.Fatalf("%s: got %d, want %d: %.200s", path, w.Code, status, w.Body.String())
	}
	return w
}
func TestAuthentication(t *testing.T) {
	a, dir := testServer(t)
	h := a.handler()
	call(t, h, "state", nil, nil, 401)
	first := credentials{Password: "long password"}
	call(t, h, "setup", credentials{Password: "short"}, nil, 400)
	session := call(t, h, "setup", first, nil, 200).Result().Cookies()[0]
	if !session.HttpOnly || !session.Secure || session.SameSite != http.SameSiteStrictMode || session.MaxAge != 2592000 {
		t.Fatal("unsafe cookie")
	}
	call(t, h, "setup", first, nil, 409)
	call(t, h, "state", nil, session, 200)
	second := credentials{Password: "second password", Current: first.Password}
	call(t, h, "change", second, session, 200)
	call(t, h, "state", nil, session, 401)
	call(t, h, "login", first, nil, 401)
	other := call(t, h, "login", second, nil, 200).Result().Cookies()[0]
	key, err := recoveryKey(dir)
	if err != nil {
		t.Fatal(err)
	}
	first.Key = key
	call(t, h, "recover", first, nil, 200)
	call(t, h, "recover", first, nil, 401)
	call(t, h, "export", nil, other, 401)
	session = call(t, h, "login", first, nil, 200).Result().Cookies()[0]
	call(t, h, "logout", struct{}{}, session, 200)
	call(t, h, "state", nil, session, 401)
}

func TestLoopbackHTTP(t *testing.T) {
	a, _ := testServer(t)
	a.localHTTP = true
	h := a.handler()
	call(t, h, "setup", credentials{Password: "long password"}, nil, 200)
	for _, tt := range []struct {
		name, origin, forwardedProto, cookie string
	}{
		{name: "localhost", origin: "http://localhost:8070", cookie: "grocio-local"},
		{name: "IPv4", origin: "http://127.0.0.1:8070", cookie: "grocio-local"},
		{name: "IPv6", origin: "http://[::1]:8070", cookie: "grocio-local"},
		{name: "LAN", origin: "http://192.168.1.10:8070"},
		{name: "external domain", origin: "http://localhost.example"},
		{name: "HTTPS proxy", origin: "http://grocio.test", forwardedProto: "https", cookie: "__Host-grocio"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			r := httptest.NewRequest("POST", tt.origin+"/api/login", strings.NewReader(`{"password":"long password"}`))
			r.Header.Set("X-Grocio", "1")
			r.Header.Set("Content-Type", "application/json")
			if tt.forwardedProto != "" {
				r.Header.Set("X-Forwarded-Proto", tt.forwardedProto)
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if tt.cookie == "" {
				if w.Code != 403 || !strings.Contains(w.Body.String(), `"https"`) {
					t.Fatalf("want HTTPS error, got %d: %s", w.Code, w.Body)
				}
				return
			}
			cookies := w.Result().Cookies()
			if w.Code != 200 || len(cookies) != 1 {
				t.Fatalf("want successful sign-in with a session cookie, got %d: %s", w.Code, w.Body)
			}
			if c := cookies[0]; c.Name != tt.cookie || c.Secure != (tt.forwardedProto == "https") || !c.HttpOnly {
				t.Fatalf("unexpected session cookie settings: name=%s, secure=%v, httpOnly=%v", c.Name, c.Secure, c.HttpOnly)
			}
			r = httptest.NewRequest("GET", tt.origin+"/api/state", nil)
			r.Header.Set("X-Forwarded-Proto", tt.forwardedProto)
			r.AddCookie(cookies[0])
			w = httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != 200 {
				t.Fatalf("session rejected: %d: %s", w.Code, w.Body)
			}
		})
	}
}

func TestOptionalPassword(t *testing.T) {
	a, dir := testServer(t)
	h := a.handler()
	status := func(handler http.Handler, c *http.Cookie) map[string]bool {
		t.Helper()
		var out map[string]bool
		if err := json.Unmarshal(call(t, handler, "status", nil, c, 200).Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	if s := status(h, nil); !s["setup"] || s["signed"] || s["password"] {
		t.Fatalf("initial status: %+v", s)
	}
	call(t, h, "state", nil, nil, 401)
	call(t, h, "setup", credentials{Skip: true, Password: "long password"}, nil, 400)
	call(t, h, "setup", credentials{}, nil, 400)
	if cookies := call(t, h, "setup", credentials{Skip: true}, nil, 200).Result().Cookies(); len(cookies) != 0 {
		t.Fatal("unexpected cookie in open mode")
	}
	if s := status(h, nil); s["setup"] || !s["signed"] || s["password"] {
		t.Fatalf("open status: %+v", s)
	}
	call(t, h, "state", nil, nil, 200)
	call(t, h, "setup", credentials{Skip: true}, nil, 409)
	call(t, h, "login", credentials{Password: "long password"}, nil, 401)
	call(t, h, "remove", credentials{}, nil, 409)
	if _, err := recoveryKey(dir); err == nil {
		t.Fatal("recovery key created without password")
	}
	if err := a.db.Close(); err != nil {
		t.Fatal(err)
	}
	fresh, err := openApp(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer fresh.db.Close()
	h = fresh.handler()
	if s := status(h, nil); s["setup"] || !s["signed"] || s["password"] {
		t.Fatalf("restarted open status: %+v", s)
	}
	call(t, h, "change", credentials{Password: "short"}, nil, 400)
	pw := credentials{Password: "added later password"}
	call(t, h, "change", pw, nil, 200)
	if s := status(h, nil); s["setup"] || s["signed"] || !s["password"] {
		t.Fatalf("protected status: %+v", s)
	}
	call(t, h, "state", nil, nil, 401)
	call(t, h, "remove", credentials{Current: pw.Password}, nil, 401)
	session := call(t, h, "login", pw, nil, 200).Result().Cookies()[0]
	if s := status(h, session); s["setup"] || !s["signed"] || !s["password"] {
		t.Fatalf("signed status: %+v", s)
	}
	call(t, h, "remove", credentials{Current: "wrong password"}, session, 401)
	call(t, h, "remove", credentials{Current: pw.Password}, session, 200)
	if s := status(h, nil); s["setup"] || !s["signed"] || s["password"] {
		t.Fatalf("removed status: %+v", s)
	}
	call(t, h, "state", nil, nil, 200)
}
func TestLegacyPasswordRemoval(t *testing.T) {
	a, _ := testServer(t)
	h := a.handler()
	pw := credentials{Password: "legacy password"}
	session := call(t, h, "setup", pw, nil, 200).Result().Cookies()[0]
	if _, err := a.db.Exec("DELETE FROM access"); err != nil {
		t.Fatal(err)
	}
	var out map[string]bool
	if err := json.Unmarshal(call(t, h, "status", nil, nil, 200).Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out["setup"] || out["signed"] || !out["password"] {
		t.Fatalf("legacy status: %+v", out)
	}
	call(t, h, "remove", credentials{Current: pw.Password}, session, 200)
	if err := json.Unmarshal(call(t, h, "status", nil, nil, 200).Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out["setup"] || !out["signed"] || out["password"] {
		t.Fatalf("post-remove legacy status: %+v", out)
	}
}
func TestAccessControls(t *testing.T) {
	a, _ := testServer(t)
	h := a.handler()
	for _, site := range []string{"same-origin", "cross-site"} {
		req := httptest.NewRequest("POST", "https://grocio.test/api/setup", strings.NewReader("{}"))
		req.Header.Set("Sec-Fetch-Site", site)
		if site == "cross-site" {
			req.Header.Set("X-Grocio", "1")
			req.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != 403 {
			t.Fatalf("csrf: %d", w.Code)
		}
	}
	for range 10 {
		call(t, h, "login", credentials{}, nil, 401)
	}
	call(t, h, "login", credentials{}, nil, 429)
	a.proxySecret = token()
	call(t, h, "state", nil, nil, 403)
	req := httptest.NewRequest("GET", "https://grocio.test/api/state", nil)
	req.Header.Set("X-Grocio-Proxy", a.proxySecret)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != 200 {
		t.Fatal("trusted proxy denied")
	}
}
func TestOperationsSurviveRestart(t *testing.T) {
	a, dir := testServer(t)
	h := a.handler()
	c := call(t, h, "setup", credentials{Password: "durable local test"}, nil, 200).Result().Cookies()[0]
	milk := Item{ID: "milch", Unit: "l", Amount: 2}
	add := Operation{token(), a.state.Epoch, []Change{{nil, &milk}}}
	call(t, h, "edit", add, c, 200)
	initial := a.state.Items[0]
	if err := a.db.Close(); err != nil {
		t.Fatal(err)
	}
	fresh, err := openApp(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer fresh.db.Close()
	h = fresh.handler()
	call(t, h, "edit", add, c, 200)
	if fresh.state.Rev != 2 || len(fresh.state.Items) != 1 {
		t.Fatal("replayed operation")
	}
	milk.Amount = 3
	edit := Operation{token(), a.state.Epoch, []Change{{&initial, &milk}}}
	call(t, h, "edit", edit, c, 200)
	remove := Operation{token(), a.state.Epoch, []Change{{&initial, nil}}}
	call(t, h, "edit", remove, c, 409)
	current := fresh.state.Items[0]
	remove.Changes[0].Before = &current
	call(t, h, "edit", remove, c, 200)
	remove.ID = token()
	call(t, h, "edit", remove, c, 200)
	if len(fresh.state.Items) != 0 {
		t.Fatal("duplicate completion resurrected item")
	}
}
func TestItemValidation(t *testing.T) {
	for _, tc := range []struct {
		amount float64
		unit   string
		valid  bool
	}{
		{1.5, "l", true}, {1.125, "kg", true}, {0.5, "pack", false}, {0, "g", false}, {2, "pc", true}, {0.0001, "ml", false}, {1, "bad", false},
	} {
		item := Item{ID: "milch", Amount: tc.amount, Unit: tc.unit}
		if item.valid() != tc.valid {
			t.Errorf("%+v", tc)
		}
	}
}
func TestImportPreviewAndRestore(t *testing.T) {
	a, _ := testServer(t)
	h := a.handler()
	c := call(t, h, "setup", credentials{Password: "restore locally"}, nil, 200).Result().Cookies()[0]
	before := a.state
	b := call(t, h, "export", nil, c, 200).Body.Bytes()
	if bytes.Contains(b, []byte("password")) || bytes.Contains(b, []byte(c.Value)) {
		t.Fatal("secret exported")
	}
	in := Import{Mode: "replace", Rev: before.Rev}
	if err := json.Unmarshal(b, &in.Data); err != nil {
		t.Fatal(err)
	}
	in.Data.Products[0].Category = "absent"
	call(t, h, "preview", in, c, 400)
	in.Data.Products[0].Category = "fruit"
	var preview Preview
	if err := json.Unmarshal(call(t, h, "preview", in, c, 200).Body.Bytes(), &preview); err != nil {
		t.Fatal(err)
	}
	call(t, h, "import", in, c, 409)
	in.Confirm = preview.Confirm
	call(t, h, "import", in, c, 200)
	call(t, h, "import", in, c, 409)
	call(t, h, "edit", Operation{token(), before.Epoch, []Change{{nil, &Item{ID: "milch", Amount: 1, Unit: "l"}}}}, c, 409)
	if a.state.Rev != before.Rev+1 || a.state.Epoch == before.Epoch {
		t.Fatal("restore must invalidate prior operations")
	}
}
func TestMerge(t *testing.T) {
	s := initialState()
	s.Items = []Item{{ID: "milch", Unit: "l", Amount: 2}, {ID: "milch", Unit: "ml", Amount: 300}, {ID: "free", Text: "Tea", Unit: "pc", Amount: 1}}
	in := Import{Rev: s.Rev, Mode: "merge", Data: initialState().export()}
	in.Data.Items = []Item{{ID: "milk2", Unit: "l", Amount: 3}, {ID: "tea", Text: "Tea", Unit: "pc", Amount: 2}}
	for i, p := range in.Data.Products {
		if p.ID == "milch" {
			in.Data.Products[i].ID = "milk2"
		}
	}
	in.Data.Categories[0], in.Data.Categories[1] = in.Data.Categories[1], in.Data.Categories[0]
	in.Data.Categories[0].Hidden = true
	p, err := in.preview(s)
	if err != nil || len(p.Matches) != 2 || p.Confirm != "" {
		t.Fatalf("expected two matches: %v", err)
	}
	in.Choices = map[string]string{"product:milk2": "milch", "free:tea": "free"}
	p, err = in.preview(s)
	if err != nil || p.Confirm == "" || len(p.Data.Items) != 3 || len(p.Data.Products) != len(s.Products) || p.Data.Items[0].Amount != 3 || p.Data.Items[1].Amount != 2 || !p.Data.Categories[0].Hidden {
		t.Fatal("file precedence", err)
	}
}

func TestUnitChangeRequiresUnchangedSource(t *testing.T) {
	s := initialState()
	milk := Item{ID: "milch", Unit: "l", Amount: 1, Stamp: token()}
	converted := Item{ID: "milch", Unit: "ml", Amount: 500}
	convert := Operation{token(), s.Epoch, []Change{{&milk, nil}, {nil, &converted}}}
	if _, err := s.apply(convert); err != errConflict {
		t.Fatal("missing source was silently converted")
	}
	s.Items = []Item{milk}
	result, err := s.apply(convert)
	if err != nil || len(result.Items) != 1 || result.Items[0].Amount != 500 || s.Items[0] != milk {
		t.Fatal("unit conversion is not atomic", err)
	}
}

func TestImportValidationAndIsolation(t *testing.T) {
	s := initialState()
	incoming := Import{Mode: "merge", Rev: s.Rev, Data: initialState().export()}
	incoming.Data.Products[0].Name = "Local farm apples"
	incoming.Data.Products[0].LegacyDE = ""
	incoming.Data.Categories[0].Hidden = true
	incoming.Data.Categories[1].Name = "Fruit and nuts"
	incoming.Keep = map[string]bool{"product:apfel": true}
	preview, err := incoming.preview(s)
	if err != nil || preview.Data.Products[0].Name != "Apple" || !preview.Data.Categories[0].Hidden || s.Categories[0].Hidden || preview.Data.Categories[1].Name != "Fruit and nuts" {
		t.Fatal("incorrect merge", err)
	}
	incoming.Data.Products = append(incoming.Data.Products, incoming.Data.Products[0])
	if _, err := incoming.preview(s); err != errInvalid {
		t.Fatal("duplicate id accepted")
	}
}

func TestHTTPSRequired(t *testing.T) {
	a, _ := testServer(t)
	w := httptest.NewRecorder()
	a.handler().ServeHTTP(w, httptest.NewRequest("GET", "http://grocio.example/api/status", nil))
	if w.Code != 403 {
		t.Fatalf("public plain HTTP returned %d", w.Code)
	}
}
