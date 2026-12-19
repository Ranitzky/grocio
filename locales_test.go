package main

import (
	"encoding/json"
	"reflect"
	"regexp"
	"strings"
	"testing"
)

func TestLocaleCoverage(t *testing.T) {
	s := initialState()
	ids := map[string]bool{}
	categoryProducts := map[string]int{}
	for _, p := range s.Products {
		categoryProducts[p.Category]++
	}
	categoryIcons := map[string]string{}
	for _, c := range s.Categories {
		if categoryProducts[c.ID] == 0 {
			t.Errorf("category %q has no starter products", c.ID)
		}
		if c.Icon == "basket" {
			t.Errorf("category %q reuses fallback icon %q", c.ID, c.Icon)
		}
		if prev, exists := categoryIcons[c.Icon]; exists {
			t.Errorf("category %q reuses icon %q already assigned to %q", c.ID, c.Icon, prev)
		}
		categoryIcons[c.Icon] = c.ID
	}
	s.eachLabel(func(l *Label) {
		if ids[l.ID] || l.Builtin != l.ID {
			t.Errorf("invalid built-in key %q", l.ID)
		}
		ids[l.ID] = true
	})
	for pair, id := range legacyKeys {
		if id == "" {
			t.Errorf("ambiguous built-in translation pair %+v", pair)
		}
	}
	messages := locales["en"].Messages
	if len(messages) == 0 || locales["de"].Name == "" {
		t.Fatal("missing default languages")
	}
	for code, locale := range locales {
		if !validText(locale.Name) || len(locale.Messages) != len(messages) || len(locale.Catalog) != len(ids) {
			t.Errorf("%s: check name, message keys and catalog IDs", code)
		}
		for key := range messages {
			if locale.Messages[key] == "" {
				t.Errorf("%s: missing message %q", code, key)
			}
		}
		for _, icon := range icons {
			if !validText(locale.Messages[icon]) {
				t.Errorf("%s: missing or invalid icon label %q", code, icon)
			}
		}
		for id := range ids {
			if !validText(locale.Catalog[id]) {
				t.Errorf("%s: missing or invalid catalog name for %q", code, id)
			}
		}
	}
}

func TestCategoryIconShapes(t *testing.T) {
	ui, err := web.ReadFile("web/ui.js")
	if err != nil {
		t.Fatal(err)
	}
	source := string(ui)
	pickerSection := regexp.MustCompile(`(?s)export const categoryIcons = \[(.*?)\];`).FindStringSubmatch(source)
	if len(pickerSection) != 2 {
		t.Fatal("categoryIcons list missing from web/ui.js")
	}
	paths := map[string]string{}
	for _, name := range icons {
		if !strings.Contains(pickerSection[1], `"`+name+`"`) {
			t.Errorf("web/ui.js: categoryIcons missing %q", name)
		}
		match := regexp.MustCompile(`(?m)^\s*` + regexp.QuoteMeta(name) + `:\s*"([^"]+)"`).FindStringSubmatch(source)
		if len(match) != 2 {
			t.Errorf("web/ui.js: missing SVG shape for icon %q", name)
			continue
		}
		if prev, exists := paths[match[1]]; exists {
			t.Errorf("web/ui.js: icon %q duplicates SVG path of %q", name, prev)
		}
		paths[match[1]] = name
	}
}

func TestLegacyCatalogRoundTrip(t *testing.T) {
	const snapshot = `{
		"rev": 7, "epoch": "existing",
		"categories": [{"id":"fruit","name":"Fruit","de":"Obst","icon":"apple","color":"peach"}],
		"products": [
			{"id":"apfel","name":"Apple","de":"Apfel","category":"fruit","unit":"kg","hidden":true},
			{"id":"banane","name":"Banana","category":"fruit","unit":"pc"},
			{"id":"orange","name":"My oranges","category":"fruit","unit":"pack"},
			{"id":"custom","name":"Conference pear","de":"Conference-Birne","category":"fruit","unit":"pc"}
		],
		"items": [{"id":"apfel","unit":"kg","amount":1.5}]
	}`
	a, dir := testServer(t)
	if _, err := a.db.Exec("UPDATE household SET body=? WHERE id=1", snapshot); err != nil {
		t.Fatal(err)
	}
	if err := a.db.Close(); err != nil {
		t.Fatal(err)
	}
	fresh, err := openApp(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer fresh.db.Close()
	s := fresh.state
	if s.Rev != 7 || s.Epoch != "existing" || s.Categories[0].Builtin != "fruit" || s.Products[0].Builtin != "apfel" {
		t.Fatal("old built-ins were not recognized", s)
	}
	for _, p := range s.Products[1:] {
		if p.Builtin != "" {
			t.Fatalf("retranslated a custom name: %+v", p)
		}
	}
	var original Household
	if err := json.Unmarshal([]byte(snapshot), &original); err != nil {
		t.Fatal(err)
	}
	export := s.export()
	if export.Format != "grocio/1" || !reflect.DeepEqual(export.Household, original) || s.Products[0].Builtin != "apfel" {
		t.Fatal("export changed the old format or the live catalog", export)
	}
	for _, mode := range []string{"merge", "replace"} {
		in := Import{Rev: s.Rev, Data: export, Mode: mode}
		p, err := in.preview(s)
		if err != nil || len(p.Differences) != 0 || !reflect.DeepEqual(p.Data, s.Household) {
			t.Fatalf("%s changed the catalog: %+v %v", mode, p, err)
		}
	}
}

func TestMergeMatchesTranslatedNames(t *testing.T) {
	s := initialState()
	in := Import{Rev: s.Rev, Mode: "merge", Data: s.export()}
	in.Data.Products[0].Label = Label{ID: "another-apple", Name: "APFEL"}
	p, err := in.preview(s)
	if err != nil || len(p.Matches) != 1 || len(p.Matches[0].Options) != 1 || p.Matches[0].Options[0].ID != "apfel" {
		t.Fatalf("translated name did not match: %+v %v", p.Matches, err)
	}
}

func TestRemappedBuiltinSurvivesBackup(t *testing.T) {
	s := initialState()
	s.Products[0].Label = Label{ID: "household-apple", Name: "Apple"}
	in := Import{Rev: s.Rev, Mode: "merge", Data: initialState().export(),
		Choices: map[string]string{"product:apfel": "household-apple"}}
	merged, err := in.preview(s)
	if err != nil {
		t.Fatal(err)
	}
	s.Household = merged.Data
	restored, err := (Import{Rev: s.Rev, Mode: "replace", Data: s.export()}).preview(s)
	if err != nil {
		t.Fatal(err)
	}
	if p := restored.Data.Products[0]; p.ID != "household-apple" || p.Builtin != "apfel" {
		t.Fatalf("lost household ID or translation key: %+v", p)
	}
}
