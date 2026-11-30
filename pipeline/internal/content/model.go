// Package content defines the on-disk content format (JSON + .go files),
// and loads, cross-checks and saves it.
package content

type Text struct {
	Ko string `json:"ko"`
	En string `json:"en,omitempty"`
}

type Concept struct {
	ID   string `json:"id"`
	Name Text   `json:"name"`
}

type Pitfall struct {
	ID         string   `json:"id"` // kebab-case, e.g. "goroutine-leak"
	Name       Text     `json:"name"`
	Summary    Text     `json:"summary"`
	Concepts   []string `json:"concepts"`   // related concept ids
	Difficulty int      `json:"difficulty"` // 1..3
	Detection  string   `json:"detection"`  // "vet" | "race" | "test" | "static"
}

type Round struct {
	ID         string   `json:"id"`
	Concepts   []string `json:"concepts"`
	Card       string   `json:"card"`       // card problem id
	Practice   []string `json:"practice"`   // quiz/write problem ids
	Assessment []string `json:"assessment"` // quiz/write/review problem ids
}

type Unit struct {
	ID     string  `json:"id"`
	Title  Text    `json:"title"`
	Rounds []Round `json:"rounds"`
}

type Curriculum struct {
	Units []Unit `json:"units"`
}

type Provenance struct {
	Model string `json:"model"`
	At    string `json:"at"` // RFC 3339
}

type Problem struct {
	ID        string      `json:"id"`
	Type      string      `json:"type"`   // "card" | "quiz" | "write" | "review"
	Status    string      `json:"status"` // "candidate" | "approved"
	Concepts  []string    `json:"concepts"`
	Pitfalls  []string    `json:"pitfalls"` // for review: must equal the pitfall set of issues
	Prereqs   []string    `json:"prereqs"`  // prerequisite concept ids
	Prompt    Text        `json:"prompt"`   // passage or card body (Markdown)
	Generated *Provenance `json:"generated,omitempty"`
	Card      *CardSpec   `json:"card,omitempty"`
	Quiz      *QuizSpec   `json:"quiz,omitempty"`
	Write     *WriteSpec  `json:"write,omitempty"`
	Review    *ReviewSpec `json:"review,omitempty"`
	Dir       string      `json:"-"` // filled on load
}

// CardSpec: running example/main.go must print ExpectedOutput exactly,
// final newline included.
type CardSpec struct {
	ExpectedOutput string `json:"expectedOutput"`
}

// QuizSpec: running code/main.go must print Choices[Answer], compared after
// trimming the output's final newline(s).
type QuizSpec struct {
	Choices     []string `json:"choices"` // 2..6, all different, non-empty, no final newline
	Answer      int      `json:"answer"`
	Explanation Text     `json:"explanation"`
}

// WriteSpec: starter/ (what the learner gets), solution/, tests/ (hidden tests),
// wrong/<n>/ (common wrong answers, at least one).
type WriteSpec struct {
	Mode        string `json:"mode"` // "blank" | "function"
	Explanation Text   `json:"explanation"`
}

// ReviewSpec: code/ (code with planted pitfalls), fixed/ (corrected code),
// detect/ (host-only tests exposing the bug when detection is test/race).
type ReviewSpec struct {
	Issues []Issue `json:"issues"` // at least one; the learner is told the count
}

type Issue struct {
	Pitfall     string `json:"pitfall"`
	File        string `json:"file"`  // file name inside code/
	Lines       [2]int `json:"lines"` // [start, end], 1-based, inclusive
	Explanation Text   `json:"explanation"`
}

// Catalog is a whole language directory (e.g. content/go) in memory.
type Catalog struct {
	Concepts   []Concept
	Pitfalls   []Pitfall
	Curriculum Curriculum
	Problems   []*Problem
}
