package content

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
)

// SaveProblem writes p.Dir/problem.json with 2-space indentation and a
// trailing newline so git diffs stay clean. The write is atomic.
func SaveProblem(p *Problem) error {
	return writeJSON(p.Dir, "problem.json", p)
}

// SaveConcepts writes root/concepts.json in the same format as SaveProblem.
func SaveConcepts(root string, concepts []Concept) error {
	return writeJSON(root, "concepts.json", concepts)
}

// SavePitfalls writes root/pitfalls.json in the same format as SaveProblem.
func SavePitfalls(root string, pitfalls []Pitfall) error {
	return writeJSON(root, "pitfalls.json", pitfalls)
}

// SaveCurriculum writes root/curriculum.json in the same format as SaveProblem.
func SaveCurriculum(root string, c Curriculum) error {
	return writeJSON(root, "curriculum.json", c)
}

// writeJSON atomically replaces dir/name with v encoded with 2-space
// indentation, a trailing newline and no HTML escaping.
func writeJSON(dir, name string, v any) error {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(v); err != nil { // Encode appends "\n"
		return err
	}
	tmp, err := os.CreateTemp(dir, "."+name+".*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(buf.Bytes()); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Chmod(tmp.Name(), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), filepath.Join(dir, name))
}
