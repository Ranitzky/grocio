package main

import (
	"encoding/hex"
	"encoding/json"
	"net/http"
	"slices"
)

const format = "grocio/1"

type Export struct {
	Format string `json:"format"`
	Household
}

func (s State) export() Export {
	h := s.Household
	h.Categories = slices.Clone(h.Categories)
	h.Products = slices.Clone(h.Products)
	h.eachLabel((*Label).exportV1)
	h.Items = slices.Clone(h.Items)
	for n := range h.Items {
		h.Items[n].Stamp = ""
	}
	return Export{format, h}
}

type Import struct {
	Rev     int64             `json:"rev"`
	Mode    string            `json:"mode"`
	Data    Export            `json:"data"`
	Choices map[string]string `json:"choices"`
	Keep    map[string]bool   `json:"keep"`
	Confirm string            `json:"confirm,omitempty"`
}
type Match struct {
	Key     string  `json:"key"`
	Name    string  `json:"name"`
	Options []Label `json:"options"`
}
type Preview struct {
	Data        Household `json:"data"`
	Matches     []Match   `json:"matches"`
	Differences []string  `json:"differences"`
	Confirm     string    `json:"confirm,omitempty"`
}

// Reserve stable IDs first. Only unmatched labels need a human decision.
func matchLabels(prefix string, old, in []Label, choices map[string]string, p *Preview) (map[string]string, error) {
	result := make(map[string]string, len(in))
	reserved := make(map[string]bool, len(in))
	for _, l := range in {
		reserved[l.ID] = true
	}
	named := map[string][]Label{}
	for _, dst := range old {
		if reserved[dst.ID] {
			result[dst.ID] = dst.ID
			continue
		}
		for _, term := range dst.matchTerms() {
			named[term] = append(named[term], dst)
		}
	}
	used := map[string]bool{}
	// Limit the size of the preview for pathological imports with identical labels.
	optionCount := 0
	for _, src := range in {
		if result[src.ID] != "" {
			continue
		}
		key := prefix + ":" + src.ID
		target := src.ID
		seen := map[string]bool{}
		var candidates []Label
		for _, term := range src.matchTerms() {
			for _, dst := range named[term] {
				if seen[dst.ID] {
					continue
				}
				seen[dst.ID] = true
				candidates = append(candidates, dst)
			}
		}
		optionCount += len(candidates)
		if optionCount > 20000 {
			return nil, errInvalid
		}
		if len(candidates) > 0 {
			p.Matches = append(p.Matches, Match{key, src.Name, candidates})
			if v := choices[key]; v != "" && v != "!" {
				if !seen[v] {
					return nil, errInvalid
				}
				target = v
			}
		}
		if used[target] {
			return nil, errInvalid
		}
		used[target] = true
		result[src.ID] = target
	}
	return result, nil
}

func labels(h Household) (cats, products, free []Label) {
	for _, c := range h.Categories {
		cats = append(cats, c.Label)
	}
	for _, v := range h.Products {
		products = append(products, v.Label)
	}
	seen := map[string]bool{}
	for _, i := range h.Items {
		if i.Text != "" && !seen[i.ID] {
			free = append(free, Label{ID: i.ID, Name: i.Text})
			seen[i.ID] = true
		}
	}
	return
}

func (in Import) merge(old Household, p *Preview) error {
	oc, op, of := labels(old)
	ic, ip, ifree := labels(in.Data.Household)
	cats, err := matchLabels("category", oc, ic, in.Choices, p)
	if err != nil {
		return err
	}
	products, err := matchLabels("product", op, ip, in.Choices, p)
	if err != nil {
		return err
	}
	free, err := matchLabels("free", of, ifree, in.Choices, p)
	if err != nil {
		return err
	}
	out := Household{Categories: []Category{}, Products: []Product{}, Items: []Item{}}
	oldCats := map[string]Category{}
	for _, c := range old.Categories {
		oldCats[c.ID] = c
	}
	for _, c := range in.Data.Categories {
		key := "category:" + c.ID
		c.ID = cats[c.ID]
		if prior, ok := oldCats[c.ID]; ok && prior != c {
			p.Differences = append(p.Differences, key)
			if in.Keep[key] {
				c = prior
			}
		}
		delete(oldCats, c.ID)
		out.Categories = append(out.Categories, c)
	}
	for _, c := range old.Categories {
		if _, ok := oldCats[c.ID]; ok {
			out.Categories = append(out.Categories, c)
		}
	}
	oldProducts := map[string]Product{}
	for _, v := range old.Products {
		oldProducts[v.ID] = v
	}
	for _, v := range in.Data.Products {
		key := "product:" + v.ID
		v.ID = products[v.ID]
		v.Category = cats[v.Category]
		if prior, ok := oldProducts[v.ID]; ok && prior != v {
			p.Differences = append(p.Differences, key)
			if in.Keep[key] {
				v = prior
			}
		}
		delete(oldProducts, v.ID)
		out.Products = append(out.Products, v)
	}
	for _, v := range old.Products {
		if _, ok := oldProducts[v.ID]; ok {
			out.Products = append(out.Products, v)
		}
	}
	seen := map[string]bool{}
	for _, i := range in.Data.Items {
		if i.Text == "" {
			i.ID = products[i.ID]
		} else {
			i.ID = free[i.ID]
		}
		out.Items = append(out.Items, i)
		seen[i.key()] = true
	}
	for _, i := range old.Items {
		if !seen[i.key()] {
			out.Items = append(out.Items, i)
		}
	}
	p.Data = out
	return nil
}

func (in Import) preview(s State) (Preview, error) {
	in.Data.Categories = slices.Clone(in.Data.Categories)
	in.Data.Products = slices.Clone(in.Data.Products)
	in.Data.eachLabel((*Label).restoreBuiltin)
	p := Preview{Data: in.Data.Household, Matches: []Match{}, Differences: []string{}}
	if in.Rev != s.Rev {
		return p, errConflict
	}
	if in.Data.Format != format || !in.Data.valid() {
		return p, errInvalid
	}
	for _, i := range in.Data.Items {
		if i.Stamp != "" {
			return p, errInvalid
		}
	}
	switch in.Mode {
	case "replace":
	case "merge":
		if err := in.merge(s.Household, &p); err != nil {
			return p, err
		}
	default:
		return p, errInvalid
	}
	if !p.Data.valid() {
		return p, errInvalid
	}
	for _, m := range p.Matches {
		if in.Choices[m.Key] == "" {
			return p, nil
		}
	}
	in.Confirm = ""
	b, _ := json.Marshal(in)
	p.Confirm = hex.EncodeToString(digest(string(b)))
	return p, nil
}
func (a *app) transfer(w http.ResponseWriter, r *http.Request) error {
	var in Import
	if err := decode(w, r, &in, 12<<20); err != nil {
		return err
	}
	p, err := in.preview(a.state)
	if err != nil {
		return err
	}
	if r.URL.Path == "/api/preview" {
		return respond(w, 200, p)
	}
	if in.Confirm == "" || p.Confirm != in.Confirm {
		return errConflict
	}
	p.Data.Items = slices.Clone(p.Data.Items)
	for j := range p.Data.Items {
		p.Data.Items[j].Stamp = token()
	}
	if err = a.save(p.Data, true, "", nil); err != nil {
		return err
	}
	return respond(w, 200, a.state)
}
