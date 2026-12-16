package main

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"time"
	"unicode/utf8"
)

const sessionLifetime = 30 * 24 * time.Hour

func digest(value string) []byte { sum := sha256.Sum256([]byte(value)); return sum[:] }

func passwordHash(password string, salt []byte) []byte {
	hash, err := pbkdf2.Key(sha256.New, password, salt, 600000, 32)
	if err != nil {
		panic(err)
	}
	return hash
}

func recoveryKey(dir string) (string, error) {
	db, err := openDB(dir)
	if err != nil {
		return "", err
	}
	defer db.Close()
	key := token()
	result, err := db.Exec("INSERT OR REPLACE INTO recovery SELECT 1,?,? FROM password WHERE id=1", digest(key), time.Now().Add(10*time.Minute).Unix())
	if err != nil {
		return "", err
	}
	n, err := result.RowsAffected()
	if err != nil || n == 0 {
		return "", errors.New("set up the household password first")
	}
	return key, nil
}

func (a *app) cookieName() string {
	if a.local {
		return "grocio-local"
	}
	return "__Host-grocio"
}
func (a *app) cookie(w http.ResponseWriter, value string, age int) {
	http.SetCookie(w, &http.Cookie{Name: a.cookieName(), Value: value, Path: "/", HttpOnly: true, Secure: !a.local, SameSite: http.SameSiteStrictMode, MaxAge: age})
}
func (a *app) session(r *http.Request) (bool, error) {
	if a.proxySecret != "" {
		return subtle.ConstantTimeCompare(digest(r.Header.Get("X-Grocio-Proxy")), digest(a.proxySecret)) == 1, nil
	}
	c, err := r.Cookie(a.cookieName())
	if err != nil {
		return false, nil
	}
	var valid bool
	err = a.db.QueryRow("SELECT EXISTS(SELECT 1 FROM sessions WHERE digest=? AND expires>?)", digest(c.Value), time.Now().Unix()).Scan(&valid)
	return valid, err
}

type credentials struct {
	Password string `json:"password"`
	Current  string `json:"current"`
	Key      string `json:"key"`
}

func (a *app) auth(w http.ResponseWriter, r *http.Request, authenticated bool) error {
	path := r.URL.Path
	if path == "/api/status" {
		var setup bool
		if err := a.db.QueryRow("SELECT NOT EXISTS(SELECT 1 FROM password)").Scan(&setup); err != nil {
			return err
		}
		return respond(w, 200, map[string]bool{"setup": setup && a.proxySecret == "", "signed": authenticated, "proxy": a.proxySecret != ""})
	}
	if a.proxySecret != "" {
		return fail(w, 403, "proxy")
	}
	if path == "/api/logout" {
		if c, err := r.Cookie(a.cookieName()); err == nil {
			if _, err = a.db.Exec("DELETE FROM sessions WHERE digest=?", digest(c.Value)); err != nil {
				return err
			}
		}
		a.cookie(w, "", -1)
		a.signalAuth()
		return respond(w, 200, true)
	}
	if path == "/api/change" && !authenticated {
		return fail(w, 401, "login")
	}
	var in credentials
	if err := decode(w, r, &in, 4096); err != nil {
		return err
	}
	now := time.Now()
	for len(a.attempts) > 0 && now.Sub(a.attempts[0]) >= time.Minute {
		a.attempts = a.attempts[1:]
	}
	if len(a.attempts) >= 10 {
		return fail(w, 429, "rate")
	}
	a.attempts = append(a.attempts, now)
	if path != "/api/login" && (utf8.RuneCountInString(in.Password) < 12 || len(in.Password) > 512) {
		return fail(w, 400, "length")
	}
	tx, err := a.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var salt, hash []byte
	err = tx.QueryRow("SELECT salt,hash FROM password WHERE id=1").Scan(&salt, &hash)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if path == "/api/setup" {
		if err == nil {
			return fail(w, 409, "configured")
		}
	} else if err != nil {
		return fail(w, 401, "credentials")
	} else if path == "/api/recover" {
		result, e := tx.Exec("DELETE FROM recovery WHERE digest=? AND expires>?", digest(in.Key), now.Unix())
		if e != nil {
			return e
		}
		if n, _ := result.RowsAffected(); n != 1 {
			return fail(w, 401, "credentials")
		}
	} else {
		candidate := in.Password
		if path == "/api/change" {
			candidate = in.Current
		}
		if subtle.ConstantTimeCompare(hash, passwordHash(candidate, salt)) != 1 {
			return fail(w, 401, "credentials")
		}
	}
	if path != "/api/login" {
		salt = []byte(token())
		if _, err = tx.Exec("INSERT OR REPLACE INTO password VALUES(1,?,?)", salt, passwordHash(in.Password, salt)); err != nil {
			return err
		}
		if _, err = tx.Exec("DELETE FROM sessions; DELETE FROM recovery"); err != nil {
			return err
		}
	}
	if _, err = tx.Exec("DELETE FROM sessions WHERE expires<=?", now.Unix()); err != nil {
		return err
	}
	key := token()
	if path != "/api/recover" && path != "/api/change" {
		if _, err = tx.Exec("INSERT INTO sessions VALUES(?,?)", digest(key), now.Add(sessionLifetime).Unix()); err != nil {
			return err
		}
	}
	if err = tx.Commit(); err != nil {
		return fmt.Errorf("save session: %w", err)
	}
	a.attempts = a.attempts[:len(a.attempts)-1]
	if path == "/api/recover" || path == "/api/change" {
		a.cookie(w, "", -1)
		a.signalAuth()
	} else {
		a.cookie(w, key, int(sessionLifetime.Seconds()))
	}
	return respond(w, 200, true)
}
func (a *app) signalAuth() { close(a.authChanged); a.authChanged = make(chan struct{}) }
