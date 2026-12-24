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
	Kind       string   `json:"kind"`       // "structure" | "idiom"
}

type Round struct {
	ID         string   `json:"id"`
	Concepts   []string `json:"concepts"`
	Card       string   `json:"card"`                // card problem id
	MoreCards  []string `json:"moreCards,omitempty"` // card problem ids shown right after Card; all cards are one step of progress
	Practice   []string `json:"practice"`            // quiz/write/review problem ids
	Assessment []string `json:"assessment"`          // quiz/write/review/brief problem ids
	Optional   []string `json:"optional,omitempty"`  // write problem ids, offered after the round is done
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
	Type      string      `json:"type"`   // "card" | "quiz" | "write" | "review" | "brief"
	Status    string      `json:"status"` // "candidate" | "approved"
	Concepts  []string    `json:"concepts"`
	Pitfalls  []string    `json:"pitfalls"` // for review: the pitfall set of issues; for brief: of conditions
	Prereqs   []string    `json:"prereqs"`  // prerequisite concept ids
	Prompt    Text        `json:"prompt"`   // passage or card body (Markdown)
	Generated *Provenance `json:"generated,omitempty"`
	Card      *CardSpec   `json:"card,omitempty"`
	Quiz      *QuizSpec   `json:"quiz,omitempty"`
	Write     *WriteSpec  `json:"write,omitempty"`
	Review    *ReviewSpec `json:"review,omitempty"`
	Brief     *BriefSpec  `json:"brief,omitempty"`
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

// ReviewSpec: code/ holds AI-written code for Request; fixed/ the corrected
// code. Summary asks what the code does; Issues are what the learner must
// judge (and, for mismatches, instruct the AI about). A review has either
// Issues or Clean: Clean means the code is fine as it is, there is no fixed/,
// and the notes say why lines that look wrong are right for this request.
// Clean reviews are only used as later reviews, never in the curriculum.
//
// Change marks a review of a change across files: before/ holds the files the
// AI was given and code/ the same files after its change. The learner picks
// which files to read. Its id is review.change.<nnn>, which names no lesson, and
// it is only used as a later review.
type ReviewSpec struct {
	Change  bool        `json:"change,omitempty"`
	Request Text        `json:"request"` // what the learner asked the AI for
	Summary SummarySpec `json:"summary"`
	Issues  []Issue     `json:"issues"` // at least one "mismatch", or empty with Clean
	Clean   []CleanNote `json:"clean,omitempty"`
}

// CleanNote explains why Lines of a clean review can stay.
type CleanNote struct {
	File        string `json:"file"`
	Lines       [2]int `json:"lines"`
	Explanation Text   `json:"explanation"`
}

// SummarySpec: a multiple-choice question on what the AI's code does.
type SummarySpec struct {
	Choices     []Text `json:"choices"` // 3..4
	Answer      int    `json:"answer"`
	Explanation Text   `json:"explanation"`
}

// Issue: Kind "mismatch" is code that does not do what was asked (needs
// HiddenTests that expose it); "practice" is code that works but is not
// idiomatic Go (no HiddenTests).
//
// GradingNote says which half fixes are still wrong. Only the grading model
// reads it, appended to Explanation as further paragraphs; learners never see it.
//
// Trace is a situation to follow through the code, shown to a learner whose
// wrong instruction got feedback that told the answer and so was withheld. It
// asks what happens and does not say it.
type Issue struct {
	Kind        string     `json:"kind"` // "mismatch" | "practice"
	Pitfall     string     `json:"pitfall"`
	File        string     `json:"file"`                // file name inside code/
	Lines       [2]int     `json:"lines"`               // [start, end], 1-based, inclusive
	AlsoLines   []AlsoLine `json:"alsoLines,omitempty"` // lines outside Lines where the right instruction also fits
	Explanation Text       `json:"explanation"`
	GradingNote *Text      `json:"gradingNote,omitempty"`
	Instruction Text       `json:"instruction"` // what a good instruction to the AI must contain (grading rubric)
	Example     *Example   `json:"example,omitempty"`
	Trace       *Text      `json:"trace,omitempty"`
	HiddenTests []string   `json:"hiddenTests,omitempty"`
}

// Example is one situation in which code/ goes wrong because of this issue, for
// a learner who answered and missed it. It is told step by step: what happens
// (Does) and the line code/ then prints (Out). File in examples/ is a test that
// does the steps and prints "> " and the output of each. The browser runs it.
type Example struct {
	File  string        `json:"file"`
	Steps []ExampleStep `json:"steps"`
}

type ExampleStep struct {
	Does Text   `json:"does"`
	Out  string `json:"out"`
}

// AlsoLine: a mark on Line is graded like a mark on the issue's own Lines. File
// is the issue's own file when empty. Why is a note for authors on what one
// would write there; learners never see it.
type AlsoLine struct {
	File string `json:"file,omitempty"`
	Line int    `json:"line"`
	Why  string `json:"why"`
}

// BriefSpec: the learner writes a request to the AI; Conditions are what a
// good request must state (1..5).
type BriefSpec struct {
	Request    Text        `json:"request"`
	Conditions []Condition `json:"conditions"`
}

// Condition: GradingNote is for the grading model only, as in Issue.
type Condition struct {
	Pitfall     string `json:"pitfall"`
	Text        Text   `json:"text"`
	Explanation Text   `json:"explanation"`
	GradingNote *Text  `json:"gradingNote,omitempty"`
}

// Catalog is a whole language directory (e.g. content/go) in memory.
type Catalog struct {
	Concepts   []Concept
	Pitfalls   []Pitfall
	Curriculum Curriculum
	Problems   []*Problem
}
