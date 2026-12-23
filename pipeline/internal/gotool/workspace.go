// Package gotool runs go commands against untrusted (AI-written) code in
// throwaway workspaces, with hard timeouts, and checks the browser-runner
// contract for learner-visible files.
package gotool

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// Workspace is a temporary Go module (module play) holding the given files.
type Workspace struct{ Dir string }

const goMod = "module play\n\ngo 1.27\n"

// NewWorkspace creates a temp directory with go.mod and the given files.
func NewWorkspace(files map[string][]byte) (*Workspace, error) {
	w, err := NewDir(files)
	if err != nil {
		return nil, err
	}
	if err := os.WriteFile(filepath.Join(w.Dir, "go.mod"), []byte(goMod), 0o644); err != nil {
		w.Close()
		return nil, err
	}
	return w, nil
}

// NewDir creates a temp directory with just the given files. File names must
// be plain base names; anything else is rejected before anything is written.
func NewDir(files map[string][]byte) (*Workspace, error) {
	for name := range files {
		if err := checkBaseName(name); err != nil {
			return nil, err
		}
	}
	dir, err := os.MkdirTemp("", "prolang-play-")
	if err != nil {
		return nil, err
	}
	w := &Workspace{Dir: dir}
	for name, data := range files {
		if err := os.WriteFile(filepath.Join(dir, name), data, 0o644); err != nil {
			w.Close()
			return nil, err
		}
	}
	return w, nil
}

func checkBaseName(name string) error {
	if name == "" || name == "." || name == ".." || name == "go.mod" ||
		strings.ContainsAny(name, `/\`) || strings.Contains(name, "..") ||
		strings.ContainsRune(name, 0) || filepath.Base(name) != name {
		return fmt.Errorf("invalid workspace file name %q: must be a plain base name", name)
	}
	return nil
}

// Close removes the workspace directory.
func (w *Workspace) Close() error { return os.RemoveAll(w.Dir) }

// ReadDir returns the files with the given extension directly inside dir
// (subdirectories excluded).
func ReadDir(dir, ext string) (map[string][]byte, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	out := map[string][]byte{}
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ext) {
			continue
		}
		b, err := os.ReadFile(filepath.Join(dir, e.Name()))
		if err != nil {
			return nil, err
		}
		out[e.Name()] = b
	}
	return out, nil
}

// ErrNoManifest means the toolchain manifest file does not exist.
var ErrNoManifest = errors.New("toolchain manifest not found")

// LoadAllowedPackages reads manifest.packages and adds "unsafe".
func LoadAllowedPackages(manifestPath string) (map[string]bool, error) {
	b, err := os.ReadFile(manifestPath)
	if errors.Is(err, os.ErrNotExist) {
		return nil, ErrNoManifest
	}
	if err != nil {
		return nil, err
	}
	var m struct {
		Packages []string `json:"packages"`
	}
	if err := json.Unmarshal(b, &m); err != nil {
		return nil, fmt.Errorf("parse %s: %w", manifestPath, err)
	}
	allowed := map[string]bool{"unsafe": true}
	for _, p := range m.Packages {
		allowed[p] = true
	}
	return allowed, nil
}

func sortedNames(files map[string][]byte) []string {
	names := make([]string, 0, len(files))
	for n := range files {
		names = append(names, n)
	}
	sort.Strings(names)
	return names
}
