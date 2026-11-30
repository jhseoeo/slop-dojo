package content

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
)

// Load reads a language directory such as content/go. JSON is parsed strictly
// (unknown fields are errors). Problems come from problems/*/problem.json.
func Load(root string) (*Catalog, error) {
	c := &Catalog{}
	if err := readJSON(filepath.Join(root, "concepts.json"), &c.Concepts); err != nil {
		return nil, err
	}
	if err := readJSON(filepath.Join(root, "pitfalls.json"), &c.Pitfalls); err != nil {
		return nil, err
	}
	if err := readJSON(filepath.Join(root, "curriculum.json"), &c.Curriculum); err != nil {
		return nil, err
	}
	entries, err := os.ReadDir(filepath.Join(root, "problems"))
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, err
	}
	for _, e := range entries { // ReadDir sorts by name
		if !e.IsDir() {
			continue
		}
		dir := filepath.Join(root, "problems", e.Name())
		p := &Problem{}
		if err := readJSON(filepath.Join(dir, "problem.json"), p); err != nil {
			return nil, err
		}
		p.Dir = dir
		c.Problems = append(c.Problems, p)
	}
	sort.SliceStable(c.Problems, func(i, j int) bool { return c.Problems[i].ID < c.Problems[j].ID })
	return c, nil
}

func readJSON(path string, v any) error {
	b, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		return fmt.Errorf("%s: %w", path, err)
	}
	if _, err := dec.Token(); err != io.EOF {
		return fmt.Errorf("%s: unexpected data after JSON value", path)
	}
	return nil
}
