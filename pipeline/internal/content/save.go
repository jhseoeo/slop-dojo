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
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(p); err != nil { // Encode appends "\n"
		return err
	}
	tmp, err := os.CreateTemp(p.Dir, ".problem.json.*")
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
	return os.Rename(tmp.Name(), filepath.Join(p.Dir, "problem.json"))
}
