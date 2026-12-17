package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

// One household has a single ordered stream of writes. The database transaction
// persists both a snapshot and the receipt for a potentially retried request.
type app struct {
	db          *sql.DB
	mu          sync.Mutex
	state       State
	changed     chan struct{}
	authChanged chan struct{}
	localHTTP   bool
	proxySecret string
	attempts    []time.Time
}

func openDB(dir string) (*sql.DB, error) {
	if err := os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite3", filepath.Join(dir, "grocio.db")+"?_busy_timeout=5000&_journal_mode=WAL&_synchronous=FULL&_txlock=immediate")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	return db, nil
}

func openApp(dir string) (*app, error) {
	db, err := openDB(dir)
	if err != nil {
		return nil, err
	}
	a := &app{db: db, changed: make(chan struct{}), authChanged: make(chan struct{})}
	if err = a.initialize(); err != nil {
		db.Close()
		return nil, err
	}
	return a, nil
}
func (a *app) initialize() error {
	_, err := a.db.Exec(`CREATE TABLE IF NOT EXISTS household (id INTEGER PRIMARY KEY CHECK(id=1), body BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, digest BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS password (id INTEGER PRIMARY KEY CHECK(id=1), salt BLOB NOT NULL, hash BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS access (id INTEGER PRIMARY KEY CHECK(id=1));
 CREATE TABLE IF NOT EXISTS sessions (digest BLOB PRIMARY KEY, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS recovery (id INTEGER PRIMARY KEY CHECK(id=1), digest BLOB NOT NULL, expires INTEGER NOT NULL);`)
	if err != nil {
		return err
	}
	var b []byte
	err = a.db.QueryRow("SELECT body FROM household WHERE id=1").Scan(&b)
	if errors.Is(err, sql.ErrNoRows) {
		a.state = initialState()
		b, _ = json.Marshal(a.state)
		_, err = a.db.Exec("INSERT INTO household VALUES(1,?)", b)
		return err
	}
	if err != nil {
		return err
	}
	if err = json.Unmarshal(b, &a.state); err != nil {
		return err
	}
	a.state.eachLabel(func(l *Label) {
		l.restoreBuiltin()
		if l.Builtin != "" {
			// A removed starter entry must not make an existing household unreadable.
			if name := locales["en"].Catalog[l.Builtin]; name != "" {
				l.Name = name
			} else {
				l.Builtin = ""
			}
		}
	})
	if !a.state.valid() || a.state.Epoch == "" {
		return errors.New("invalid household")
	}
	return nil
}

func (a *app) save(h Household, imported bool, id string, digest []byte) error {
	if !h.valid() {
		return errInvalid
	}
	next := State{Household: h, Rev: a.state.Rev + 1, Epoch: a.state.Epoch}
	if imported {
		next.Epoch = token()
	}
	b, err := json.Marshal(next)
	if err != nil {
		return err
	}
	tx, err := a.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if id != "" {
		if _, err = tx.Exec("INSERT INTO receipts VALUES(?,?)", id, digest); err != nil {
			return err
		}
	}
	if _, err = tx.Exec("UPDATE household SET body=? WHERE id=1", b); err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	a.state = next
	close(a.changed)
	a.changed = make(chan struct{})
	return nil
}
