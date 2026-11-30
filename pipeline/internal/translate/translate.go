// Package translate fills the English side of content Texts from the Korean
// original, one model call per problem (or per catalog).
package translate

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"fmt"
	"strings"

	"prolang/internal/content"
	"prolang/internal/llm"
	"prolang/internal/validate"
)

//go:embed prompt.md
var systemPrompt string

// responseSchema is the structured-output schema: every object lists all of
// its properties in required, nothing else.
var responseSchema = map[string]any{
	"type": "object",
	"properties": map[string]any{
		"items": map[string]any{
			"type": "array",
			"items": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"key": map[string]any{"type": "string"},
					"en":  map[string]any{"type": "string"},
				},
				"required": []any{"en", "key"},
			},
		},
	},
	"required": []any{"items"},
}

// pending returns the texts that have Korean but no English yet.
func pending(texts []content.NamedText) []content.NamedText {
	var out []content.NamedText
	for _, nt := range texts {
		if strings.TrimSpace(nt.Text.Ko) != "" && strings.TrimSpace(nt.Text.En) == "" {
			out = append(out, nt)
		}
	}
	return out
}

// Pending reports how many Texts of p still lack English.
func Pending(p *content.Problem) int { return len(pending(content.ProblemTexts(p))) }

// fill sends todo to the model in one call and sets En on each text. The
// response keys must be exactly the request keys and every en non-empty. On
// error some texts may already be filled, so callers pass a copy.
func fill(ctx context.Context, m llm.Model, todo []content.NamedText) error {
	type reqItem struct {
		Key string `json:"key"`
		Ko  string `json:"ko"`
	}
	byKey := make(map[string]*content.Text, len(todo))
	items := make([]reqItem, 0, len(todo))
	for _, nt := range todo {
		if _, dup := byKey[nt.Key]; dup {
			return fmt.Errorf("duplicate text key %q in request", nt.Key)
		}
		byKey[nt.Key] = nt.Text
		items = append(items, reqItem{nt.Key, nt.Text.Ko})
	}
	var user bytes.Buffer
	enc := json.NewEncoder(&user)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(map[string]any{"items": items}); err != nil {
		return err
	}
	raw, err := m.Complete(ctx, llm.Request{System: systemPrompt, User: user.String(), Schema: responseSchema})
	if err != nil {
		return fmt.Errorf("model: %w", err)
	}

	var resp struct {
		Items []struct {
			Key string `json:"key"`
			En  string `json:"en"`
		} `json:"items"`
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&resp); err != nil {
		return fmt.Errorf("bad model response: %w", err)
	}
	seen := map[string]bool{}
	for _, it := range resp.Items {
		if _, ok := byKey[it.Key]; !ok {
			return fmt.Errorf("model returned unexpected key %q", it.Key)
		}
		if seen[it.Key] {
			return fmt.Errorf("model returned key %q twice", it.Key)
		}
		if strings.TrimSpace(it.En) == "" {
			return fmt.Errorf("model returned empty en for %q", it.Key)
		}
		seen[it.Key] = true
		byKey[it.Key].En = it.En
	}
	for _, nt := range todo {
		if !seen[nt.Key] {
			return fmt.Errorf("model response is missing key %q", nt.Key)
		}
	}
	return nil
}

func findings(fs []validate.Finding) error {
	if len(fs) == 0 {
		return nil
	}
	msgs := make([]string, len(fs))
	for i, f := range fs {
		msgs[i] = f.Message
	}
	return fmt.Errorf("translation rejected: %s", strings.Join(msgs, "; "))
}

// Translate fills every empty en of p (where ko is present) with one model
// call, then saves p. Nothing is saved, and p is left unchanged, unless the
// reply covers exactly the requested keys and the result passes CheckI18n
// with English required. With nothing to translate it does nothing.
func Translate(ctx context.Context, m llm.Model, p *content.Problem) error {
	if Pending(p) == 0 {
		return nil
	}
	cp, err := clone(p)
	if err != nil {
		return err
	}
	if err := fill(ctx, m, pending(content.ProblemTexts(cp))); err != nil {
		return err
	}
	if err := findings(validate.CheckI18n(cp, true)); err != nil {
		return err
	}
	if err := content.SaveProblem(cp); err != nil {
		return err
	}
	*p = *cp
	return nil
}

func clone(p *content.Problem) (*content.Problem, error) {
	b, err := json.Marshal(p)
	if err != nil {
		return nil, err
	}
	cp := &content.Problem{}
	if err := json.Unmarshal(b, cp); err != nil {
		return nil, err
	}
	cp.Dir = p.Dir
	return cp, nil
}

// TranslateCatalogTexts fills the missing English of concept names, pitfall
// names and summaries, and unit titles under root with one model call. The
// three files are written only if the whole translation passes the same
// checks as problem texts.
func TranslateCatalogTexts(ctx context.Context, m llm.Model, root string) error {
	cat, err := content.Load(root)
	if err != nil {
		return err
	}
	all := content.CatalogTexts(cat)
	todo := pending(all)
	if len(todo) == 0 {
		return nil
	}
	if err := fill(ctx, m, todo); err != nil {
		return err
	}
	var fs []validate.Finding
	for _, nt := range all {
		if strings.TrimSpace(nt.Text.Ko) != "" {
			fs = append(fs, validate.CheckText(nt.Key, *nt.Text, true)...)
		}
	}
	if err := findings(fs); err != nil {
		return err
	}
	if err := content.SaveConcepts(root, cat.Concepts); err != nil {
		return err
	}
	if err := content.SavePitfalls(root, cat.Pitfalls); err != nil {
		return err
	}
	return content.SaveCurriculum(root, cat.Curriculum)
}
