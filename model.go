package main

import (
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

//go:embed catalog.json
var seed []byte

type Label struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Builtin  string `json:"builtin,omitempty"`
	LegacyDE string `json:"de,omitempty"`
	Hidden   bool   `json:"hidden,omitempty"`
}
type Category struct {
	Label
	Icon  string `json:"icon"`
	Color string `json:"color"`
}
type Product struct {
	Label
	Category string `json:"category"`
	Unit     string `json:"unit"`
}
type Item struct {
	ID     string  `json:"id"`
	Text   string  `json:"text,omitempty"`
	Unit   string  `json:"unit"`
	Amount float64 `json:"amount"`
	Stamp  string  `json:"stamp,omitempty"`
}

func (i Item) key() string { return i.ID + ":" + i.Unit }

type Household struct {
	Categories []Category `json:"categories"`
	Products   []Product  `json:"products"`
	Items      []Item     `json:"items"`
}
type State struct {
	Household
	Rev   int64  `json:"rev"`
	Epoch string `json:"epoch"`
}

func token() string {
	var b [32]byte
	rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

var identifier = regexp.MustCompile("^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$")
var units = []string{"pc", "pack", "kg", "g", "l", "ml"}
var colors = []string{"sage", "peach", "sky", "honey", "lilac", "teal"}
var icons = []string{
	"leaf", "apple", "milk", "bread", "fish", "fridge", "snowflake",
	"jar", "chili", "whisk", "bowl", "cookie", "mug", "bottle",
	"broom", "soap", "medkit", "pacifier", "paw", "home", "basket",
}

func validText(s string) bool {
	return s != "" && strings.TrimSpace(s) == s && utf8.RuneCountInString(s) <= 120 && strings.IndexFunc(s, unicode.IsControl) < 0
}
func (l Label) valid() bool {
	if !identifier.MatchString(l.ID) || !validText(l.Name) {
		return false
	}
	if l.Builtin != "" {
		return l.LegacyDE == "" && locales["en"].Catalog[l.Builtin] == l.Name
	}
	return l.LegacyDE == "" || validText(l.LegacyDE)
}
func (i Item) valid() bool {
	if !identifier.MatchString(i.ID) || !slices.Contains(units, i.Unit) || i.Amount <= 0 || i.Amount > 999999 || (i.Stamp != "" && !identifier.MatchString(i.Stamp)) {
		return false
	}
	if i.Text != "" && !validText(i.Text) {
		return false
	}
	if i.Unit == "pc" || i.Unit == "pack" {
		return math.Trunc(i.Amount) == i.Amount
	}
	return math.Round(i.Amount*1000)/1000 == i.Amount
}
func (h Household) valid() bool {
	if len(h.Categories) == 0 || len(h.Categories) > 200 || h.Products == nil || len(h.Products) > 5000 || h.Items == nil || len(h.Items) > 2000 {
		return false
	}
	cats, products, items := map[string]bool{}, map[string]bool{}, map[string]bool{}
	for _, c := range h.Categories {
		if !c.valid() || cats[c.ID] || !slices.Contains(colors, c.Color) || !slices.Contains(icons, c.Icon) {
			return false
		}
		cats[c.ID] = true
	}
	for _, p := range h.Products {
		if !p.valid() || products[p.ID] || !cats[p.Category] || !slices.Contains(units, p.Unit) {
			return false
		}
		products[p.ID] = true
	}
	for _, i := range h.Items {
		if !i.valid() || items[i.key()] || products[i.ID] != (i.Text == "") {
			return false
		}
		items[i.key()] = true
	}
	return true
}

var errConflict = errors.New("conflict")
var errInvalid = errors.New("invalid")

type Change struct {
	Before *Item `json:"before"`
	After  *Item `json:"after"`
}
type Operation struct {
	ID      string   `json:"id"`
	Epoch   string   `json:"epoch"`
	Changes []Change `json:"changes"`
}

// Compare only affected rows. A unit change can move an amount into an existing row.
func (s State) apply(op Operation) (Household, error) {
	h := s.Household
	if len(op.Changes) < 1 || len(op.Changes) > len(units) || !identifier.MatchString(op.ID) {
		return h, errInvalid
	}
	if op.Epoch != s.Epoch {
		return h, errConflict
	}
	h.Items = make([]Item, len(s.Items))
	copy(h.Items, s.Items)
	seen := map[string]bool{}
	for _, change := range op.Changes {
		before, after := change.Before, change.After
		if before == nil && after == nil {
			return h, errInvalid
		}
		row := before
		if row == nil {
			row = after
		}
		if !row.valid() || seen[row.key()] || (after != nil && after.key() != row.key()) {
			return h, errInvalid
		}
		seen[row.key()] = true
		index := slices.IndexFunc(h.Items, func(i Item) bool { return i.key() == row.key() })
		// A second checkout is harmless. A unit conversion still needs its source.
		if index < 0 && after == nil && len(op.Changes) == 1 {
			continue
		}
		if (index < 0) != (before == nil) || (index >= 0 && h.Items[index] != *before) {
			return h, errConflict
		}
		if after == nil {
			h.Items = slices.Delete(h.Items, index, index+1)
			continue
		}
		next := *after
		next.Stamp = op.ID
		if index >= 0 {
			h.Items[index] = next
		} else {
			h.Items = append(h.Items, next)
		}
	}
	if !h.valid() {
		return h, errInvalid
	}
	return h, nil
}

func initialState() State {
	s := State{Rev: 1, Epoch: token()}
	if err := json.Unmarshal(seed, &s.Household); err != nil {
		panic(err)
	}
	s.Items = []Item{}
	s.eachLabel((*Label).useBuiltin)
	if !s.valid() {
		panic("invalid built-in catalog")
	}
	return s
}
