package validate

import (
	"fmt"
	"go/scanner"
	"go/token"
	"regexp"
	"sort"
	"strings"

	"prolang/internal/content"
)

// CheckI18n checks every Text of p: ko must be filled; with requireEn, en must
// be filled too. When en is present, the code fragments in it (fenced blocks
// and inline `spans`) must be the same set as in ko, so translation cannot
// alter code. Messages name the field path.
func CheckI18n(p *content.Problem, requireEn bool) []Finding {
	var fs []Finding
	for _, nt := range content.ProblemTexts(p) {
		for _, f := range CheckText(nt.Key, *nt.Text, requireEn) {
			f.ProblemID = p.ID
			fs = append(fs, f)
		}
	}
	return fs
}

// CheckText applies the CheckI18n rules to one Text named path. Findings have
// no ProblemID; the caller fills it in if it has one.
func CheckText(path string, t content.Text, requireEn bool) []Finding {
	add := func(format string, args ...any) []Finding {
		return []Finding{{Code: "E_I18N", Message: path + ": " + fmt.Sprintf(format, args...)}}
	}
	if strings.TrimSpace(t.Ko) == "" {
		return add("ko text is empty")
	}
	if strings.TrimSpace(t.En) == "" {
		if requireEn {
			return add("en text is missing")
		}
		return nil
	}
	ko, en := codeFragments(t.Ko), codeFragments(t.En)
	onlyKo, onlyEn := setDiff(ko, en), setDiff(en, ko)
	if len(onlyKo) > 0 || len(onlyEn) > 0 {
		return add("code fragments differ between ko and en: only in ko %q, only in en %q", onlyKo, onlyEn)
	}
	return nil
}

var (
	fencedBlock = regexp.MustCompile("(?s)```(.*?)```")
	inlineSpan  = regexp.MustCompile("`([^`\n]+)`")
)

// codeFragments returns the distinct code fragments of s: fenced blocks first
// (without their info string, trimmed), then inline spans in what remains.
func codeFragments(s string) []string {
	set := map[string]bool{}
	rest := fencedBlock.ReplaceAllStringFunc(s, func(m string) string {
		body := fencedBlock.FindStringSubmatch(m)[1]
		if nl := strings.IndexByte(body, '\n'); nl >= 0 {
			body = body[nl+1:] // drop the info string ("go")
		}
		set[strings.TrimSpace(body)] = true
		return " "
	})
	for _, m := range inlineSpan.FindAllStringSubmatch(rest, -1) {
		set[strings.TrimSpace(m[1])] = true
	}
	out := make([]string, 0, len(set))
	for f := range set {
		out = append(out, f)
	}
	sort.Strings(out)
	return out
}

// setDiff returns the elements of a that are not in b (both sorted sets).
func setDiff(a, b []string) []string {
	in := map[string]bool{}
	for _, x := range b {
		in[x] = true
	}
	var out []string
	for _, x := range a {
		if !in[x] {
			out = append(out, x)
		}
	}
	return out
}

// isHangul reports whether r is a Hangul syllable, jamo or compatibility jamo.
func isHangul(r rune) bool {
	return (r >= 0xAC00 && r <= 0xD7A3) || (r >= 0x1100 && r <= 0x11FF) || (r >= 0x3130 && r <= 0x318F)
}

// hangulFinding is the finding for Hangul on the given lines of a learner file.
func hangulFinding(p *content.Problem, path string, lines []int) []Finding {
	if len(lines) == 0 {
		return nil
	}
	return []Finding{{p.ID, "E_I18N", fmt.Sprintf(
		"%s:%s: Korean in a comment or string literal; code is shared across languages, write it in English",
		path, joinInts(lines))}}
}

// hangulLines returns the sorted lines of src where a comment, string or rune
// literal contains Hangul. Code is shared across display languages (spec
// §7.5), so its comments and literals are written in English. Identifiers are
// not checked; the scan tolerates syntax errors.
func hangulLines(src []byte) []int {
	fset := token.NewFileSet()
	file := fset.AddFile("", fset.Base(), len(src))
	var s scanner.Scanner
	s.Init(file, src, func(token.Position, string) {}, scanner.ScanComments)
	seen := map[int]bool{}
	for {
		pos, tok, lit := s.Scan()
		if tok == token.EOF {
			break
		}
		if tok != token.COMMENT && tok != token.STRING && tok != token.CHAR {
			continue
		}
		line := fset.Position(pos).Line
		for _, r := range lit {
			switch {
			case r == '\n':
				line++
			case isHangul(r):
				seen[line] = true
			}
		}
	}
	lines := make([]int, 0, len(seen))
	for l := range seen {
		lines = append(lines, l)
	}
	sort.Ints(lines)
	return lines
}
