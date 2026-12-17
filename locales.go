package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"slices"
	"strings"
)

type locale struct {
	Name     string            `json:"name"`
	Messages map[string]string `json:"messages"`
	Catalog  map[string]string `json:"catalog"`
}

var locales = loadLocales()

func loadLocales() map[string]locale {
	files, err := fs.Glob(web, "web/locales/*.json")
	if err != nil {
		panic(err)
	}
	result := make(map[string]locale, len(files))
	for _, file := range files {
		data, err := web.ReadFile(file)
		if err != nil {
			panic(err)
		}
		var l locale
		if err := json.Unmarshal(data, &l); err != nil {
			panic(fmt.Errorf("%s: %w", file, err))
		}
		code := strings.TrimSuffix(strings.TrimPrefix(file, "web/locales/"), ".json")
		result[code] = l
	}
	return result
}

// Keep translations in the app shell. A household only needs a reference and
// a fallback name, even when more languages are added after setup.
func (l *Label) useBuiltin() {
	l.Builtin = l.ID
	l.Name = locales["en"].Catalog[l.ID]
}

func (l Label) matchTerms() []string {
	terms := []string{strings.ToLower(l.Name)}
	if l.LegacyDE != "" {
		terms = append(terms, strings.ToLower(l.LegacyDE))
	}
	if l.Builtin != "" {
		for _, translation := range locales {
			if name := translation.Catalog[l.Builtin]; name != "" {
				terms = append(terms, strings.ToLower(name))
			}
		}
	}
	// Keep match options stable across repeated previews.
	slices.Sort(terms)
	return slices.Compact(terms)
}

// A merge may have mapped a built-in to a different household ID. Only
// unambiguous pairs can recover the original key in a grocio/1 backup.
type legacyNames struct{ en, de string }

var legacyKeys = func() map[legacyNames]string {
	keys := map[legacyNames]string{}
	for id, name := range locales["en"].Catalog {
		pair := legacyNames{name, locales["de"].Catalog[id]}
		if _, exists := keys[pair]; exists {
			keys[pair] = ""
		} else {
			keys[pair] = id
		}
	}
	return keys
}()

// Older snapshots and grocio/1 files store an English/German pair. A rename
// removed the German field, so an ID alone must never re-enable translations.
func (l *Label) restoreBuiltin() {
	if l.LegacyDE == "" || l.Builtin != "" {
		return
	}
	key := l.ID
	if l.Name != locales["en"].Catalog[key] || l.LegacyDE != locales["de"].Catalog[key] {
		key = legacyKeys[legacyNames{l.Name, l.LegacyDE}]
	}
	if key != "" {
		l.Builtin = key
		l.LegacyDE = ""
	}
}

func (l *Label) exportV1() {
	if l.Builtin != "" {
		l.Name = locales["en"].Catalog[l.Builtin]
		l.LegacyDE = locales["de"].Catalog[l.Builtin]
		l.Builtin = ""
	}
}

func (h Household) eachLabel(fn func(*Label)) {
	for i := range h.Categories {
		fn(&h.Categories[i].Label)
	}
	for i := range h.Products {
		fn(&h.Products[i].Label)
	}
}
