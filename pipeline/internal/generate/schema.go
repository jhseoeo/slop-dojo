package generate

import (
	"bytes"
	"encoding/json"
	"fmt"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// ResponseSchema returns the JSON schema the model's reply must follow for a
// problem type, or nil for an unknown type. It uses only the subset Claude
// structured outputs accept: every object lists all of its properties in
// required, and there are no length/pattern/range/format keywords.
func ResponseSchema(problemType string) map[string]any {
	props := map[string]any{
		"prompt": str(),
		"files":  arr(obj(map[string]any{"path": str(), "content": str()})),
	}
	switch problemType {
	case "card":
		props["expectedOutput"] = str()
	case "quiz":
		props["choices"] = arr(str())
		props["answer"] = map[string]any{"type": "integer"}
		props["explanation"] = str()
	case "write":
		props["mode"] = map[string]any{"type": "string", "enum": []any{"blank", "function"}}
		props["explanation"] = str()
	case "review":
		props["issues"] = arr(obj(map[string]any{
			"pitfall":     str(),
			"file":        str(),
			"startLine":   map[string]any{"type": "integer"},
			"endLine":     map[string]any{"type": "integer"},
			"explanation": str(),
		}))
	default:
		return nil
	}
	return obj(props)
}

func str() map[string]any                     { return map[string]any{"type": "string"} }
func arr(items map[string]any) map[string]any { return map[string]any{"type": "array", "items": items} }

func obj(props map[string]any) map[string]any {
	req := make([]any, 0, len(props))
	for _, k := range sortedProps(props) {
		req = append(req, k)
	}
	return map[string]any{"type": "object", "properties": props, "required": req}
}

func sortedProps(m map[string]any) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// response is the decoded model reply; each type fills its own fields. Text
// fields are Korean.
type response struct {
	Prompt         string     `json:"prompt"`
	Files          []fileOut  `json:"files"`
	ExpectedOutput string     `json:"expectedOutput"`
	Choices        []string   `json:"choices"`
	Answer         int        `json:"answer"`
	Explanation    string     `json:"explanation"`
	Mode           string     `json:"mode"`
	Issues         []issueOut `json:"issues"`
}

type fileOut struct {
	Path    string `json:"path"`
	Content string `json:"content"`
}

type issueOut struct {
	Pitfall     string `json:"pitfall"`
	File        string `json:"file"`
	StartLine   int    `json:"startLine"`
	EndLine     int    `json:"endLine"`
	Explanation string `json:"explanation"`
}

// decodeResponse checks raw against the type's schema (no missing or extra
// fields, right JSON types and enum values) and decodes it.
func decodeResponse(problemType string, raw []byte) (*response, error) {
	var v any
	if err := json.Unmarshal(raw, &v); err != nil {
		return nil, fmt.Errorf("reply is not valid JSON: %v", err)
	}
	if err := conforms(v, ResponseSchema(problemType), "$"); err != nil {
		return nil, err
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	r := &response{}
	if err := dec.Decode(r); err != nil {
		return nil, fmt.Errorf("reply does not match the schema: %v", err)
	}
	return r, nil
}

// conforms checks v against the schema subset produced by ResponseSchema.
func conforms(v any, schema map[string]any, at string) error {
	switch schema["type"] {
	case "object":
		m, ok := v.(map[string]any)
		if !ok {
			return fmt.Errorf("%s: want an object", at)
		}
		props := schema["properties"].(map[string]any)
		for k := range m {
			if _, ok := props[k]; !ok {
				return fmt.Errorf("%s: unknown field %q", at, k)
			}
		}
		for _, k := range sortedProps(props) {
			x, ok := m[k]
			if !ok {
				return fmt.Errorf("%s: missing field %q", at, k)
			}
			if err := conforms(x, props[k].(map[string]any), at+"."+k); err != nil {
				return err
			}
		}
	case "array":
		xs, ok := v.([]any)
		if !ok {
			return fmt.Errorf("%s: want an array", at)
		}
		for i, x := range xs {
			if err := conforms(x, schema["items"].(map[string]any), fmt.Sprintf("%s[%d]", at, i)); err != nil {
				return err
			}
		}
	case "string":
		s, ok := v.(string)
		if !ok {
			return fmt.Errorf("%s: want a string", at)
		}
		if enum, ok := schema["enum"].([]any); ok {
			for _, e := range enum {
				if e == s {
					return nil
				}
			}
			return fmt.Errorf("%s: %q is not one of %v", at, s, enum)
		}
	case "integer":
		f, ok := v.(float64)
		if !ok || f != float64(int(f)) {
			return fmt.Errorf("%s: want an integer", at)
		}
	}
	return nil
}

// allowedDirs are the directories a problem type may put files in; write's
// wrong/<n>/ is handled separately.
var allowedDirs = map[string][]string{
	"card":   {"example"},
	"quiz":   {"code"},
	"write":  {"starter", "solution", "tests"},
	"review": {"code", "tests", "hidden", "fixed"},
}

var (
	goFileName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]*\.go$`)
	digits     = regexp.MustCompile(`^[0-9]+$`)
)

// checkPath enforces the file layout for AI-written paths: exactly
// <dir>/<name>.go with dir allowed for the type, or wrong/<n>/<name>.go for
// write. Nothing that could escape the problem directory passes.
func checkPath(problemType, path string) error {
	switch {
	case path == "":
		return fmt.Errorf("empty path")
	case strings.ContainsRune(path, '\\'):
		return fmt.Errorf("path %q: backslashes are not allowed", path)
	case strings.HasPrefix(path, "/") || filepath.IsAbs(path):
		return fmt.Errorf("path %q: absolute paths are not allowed", path)
	}
	segs := strings.Split(path, "/")
	for _, s := range segs {
		switch s {
		case "":
			return fmt.Errorf("path %q: empty path segment", path)
		case ".", "..":
			return fmt.Errorf("path %q: %q segments are not allowed", path, s)
		}
	}
	name := segs[len(segs)-1]
	if !goFileName.MatchString(name) {
		return fmt.Errorf("path %q: file name must look like name.go (letters, digits, _ and -)", path)
	}
	dirOK := false
	switch len(segs) {
	case 2:
		for _, d := range allowedDirs[problemType] {
			dirOK = dirOK || segs[0] == d
		}
	case 3:
		dirOK = problemType == "write" && segs[0] == "wrong" && digits.MatchString(segs[1])
	}
	if !dirOK {
		return fmt.Errorf("path %q: must be <dir>/<name>.go with dir one of %s", path, dirList(problemType))
	}
	return nil
}

func dirList(problemType string) string {
	ds := append([]string(nil), allowedDirs[problemType]...)
	if problemType == "write" {
		ds = append(ds, "wrong/<n>")
	}
	return strings.Join(ds, ", ")
}
