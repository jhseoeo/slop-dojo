package content

import (
	"fmt"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// RefError is one cross-reference or schema problem. Where is the problem id
// for problem errors, "curriculum.<unit>.<round>" for curriculum errors
// ("curriculum.<unit>" for a duplicate unit id), and
// "pitfall.<id>" / "concept.<id>" for catalog entries. Code is E_REF or E_SCHEMA.
type RefError struct {
	Where  string `json:"where"`
	Code   string `json:"code"`
	Detail string `json:"detail"`
}

func (e RefError) Error() string { return e.Where + " " + e.Code + ": " + e.Detail }

var problemID = regexp.MustCompile(`^(card|quiz|write|review|brief)\.[a-z0-9]+(-[a-z0-9]+)*\.[0-9]{3}$`)

// CheckRefs validates ids, references, specs and enumerations of a catalog.
func CheckRefs(c *Catalog) []RefError {
	var errs []RefError
	add := func(where, code, format string, args ...any) {
		errs = append(errs, RefError{where, code, fmt.Sprintf(format, args...)})
	}

	concepts := map[string]bool{}
	for _, x := range c.Concepts {
		if concepts[x.ID] {
			add("concept."+x.ID, "E_SCHEMA", "duplicate concept id")
		}
		concepts[x.ID] = true
	}
	pitfalls := map[string]bool{}
	conceptsOf := map[string][]string{}
	for _, x := range c.Pitfalls {
		where := "pitfall." + x.ID
		if pitfalls[x.ID] {
			add(where, "E_SCHEMA", "duplicate pitfall id")
		}
		pitfalls[x.ID] = true
		conceptsOf[x.ID] = x.Concepts
		for _, cid := range x.Concepts {
			if !concepts[cid] {
				add(where, "E_REF", "unknown concept %q", cid)
			}
		}
		if x.Difficulty < 1 || x.Difficulty > 3 {
			add(where, "E_SCHEMA", "difficulty %d not in 1..3", x.Difficulty)
		}
		if x.Kind != "structure" && x.Kind != "idiom" {
			add(where, "E_SCHEMA", "kind %q not one of structure|idiom", x.Kind)
		}
	}

	types := map[string]string{}
	clean, change := map[string]bool{}, map[string]bool{}
	seen := map[string]bool{}
	for _, p := range c.Problems {
		if seen[p.ID] {
			add(p.ID, "E_SCHEMA", "duplicate problem id")
		}
		seen[p.ID] = true
		types[p.ID] = p.Type
		clean[p.ID] = p.Review != nil && len(p.Review.Clean) > 0
		change[p.ID] = p.Review != nil && p.Review.Change
		checkProblem(p, concepts, pitfalls, add)
		if change[p.ID] {
			checkChangePrereqs(p, conceptsOf, add)
		}
	}

	units, rounds := map[string]bool{}, map[string]bool{}
	for _, u := range c.Curriculum.Units {
		if units[u.ID] {
			add("curriculum."+u.ID, "E_SCHEMA", "duplicate unit id")
		}
		units[u.ID] = true
		for _, r := range u.Rounds {
			where := "curriculum." + u.ID + "." + r.ID
			if rounds[r.ID] {
				add(where, "E_SCHEMA", "duplicate round id %q (round ids are unique across the curriculum)", r.ID)
			}
			rounds[r.ID] = true
			for _, cid := range r.Concepts {
				if !concepts[cid] {
					add(where, "E_REF", "unknown concept %q", cid)
				}
			}
			slot := func(name, id string, allowed ...string) {
				t, ok := types[id]
				switch {
				case !ok:
					add(where, "E_REF", "%s: unknown problem %q", name, id)
				case clean[id]:
					add(where, "E_REF", "%s: problem %q has nothing to fix; lessons show how many spots to find", name, id)
				case change[id]:
					add(where, "E_REF", "%s: problem %q is a change across files; it mixes lessons and comes only as a later review", name, id)
				case !contains(allowed, t):
					add(where, "E_REF", "%s: problem %q is type %q, want %s", name, id, t, strings.Join(allowed, "|"))
				}
			}
			slot("card", r.Card, "card")
			for _, id := range r.MoreCards {
				slot("moreCards", id, "card")
			}
			for _, id := range r.Practice {
				slot("practice", id, "quiz", "write", "review")
			}
			for _, id := range r.Assessment {
				slot("assessment", id, "quiz", "write", "review", "brief")
			}
			for _, id := range r.Optional {
				slot("optional", id, "write")
			}
		}
	}
	return errs
}

func checkProblem(p *Problem, concepts, pitfalls map[string]bool, add func(where, code, format string, args ...any)) {
	if !problemID.MatchString(p.ID) {
		add(p.ID, "E_SCHEMA", "id does not match <type>.<topic>.<nnn>")
	} else if prefix, _, _ := strings.Cut(p.ID, "."); prefix != p.Type {
		add(p.ID, "E_SCHEMA", "id prefix %q differs from type %q", prefix, p.Type)
	}
	if p.Dir != "" && filepath.Base(p.Dir) != p.ID {
		add(p.ID, "E_SCHEMA", "directory %q does not match id", filepath.Base(p.Dir))
	}
	if p.Status != "candidate" && p.Status != "approved" {
		add(p.ID, "E_SCHEMA", "status %q not candidate|approved", p.Status)
	}
	for _, id := range p.Concepts {
		if !concepts[id] {
			add(p.ID, "E_REF", "unknown concept %q", id)
		}
	}
	for _, id := range p.Prereqs {
		if !concepts[id] {
			add(p.ID, "E_REF", "unknown prereq concept %q", id)
		}
	}
	for _, id := range p.Pitfalls {
		if !pitfalls[id] {
			add(p.ID, "E_REF", "unknown pitfall %q", id)
		}
	}

	specs := map[string]bool{"card": p.Card != nil, "quiz": p.Quiz != nil, "write": p.Write != nil, "review": p.Review != nil, "brief": p.Brief != nil}
	var filled []string
	for name, ok := range specs {
		if ok {
			filled = append(filled, name)
		}
	}
	sort.Strings(filled)
	if _, known := specs[p.Type]; !known {
		add(p.ID, "E_SCHEMA", "unknown type %q", p.Type)
	} else if len(filled) != 1 || filled[0] != p.Type {
		add(p.ID, "E_SCHEMA", "type %q needs exactly its own spec, found specs: %v", p.Type, filled)
	}

	if p.Type == "review" && p.Review != nil {
		checkReview(p, pitfalls, add)
	}
	if p.Type == "brief" && p.Brief != nil {
		checkBrief(p, pitfalls, add)
	}
}

// checkChangePrereqs requires a change review to wait for every lesson it draws
// on: the learner is not told which structure it is about, so it must be one
// they know.
func checkChangePrereqs(p *Problem, conceptsOf map[string][]string, add func(where, code, format string, args ...any)) {
	need := append([]string{}, p.Concepts...)
	for _, id := range p.Pitfalls {
		need = append(need, conceptsOf[id]...)
	}
	told := map[string]bool{}
	for _, id := range need {
		if !contains(p.Prereqs, id) && !told[id] {
			told[id] = true
			add(p.ID, "E_SCHEMA", "a change across files needs concept %q in prereqs", id)
		}
	}
}

func listedSet(p *Problem) map[string]bool {
	listed := map[string]bool{}
	for _, id := range p.Pitfalls {
		listed[id] = true
	}
	return listed
}

func checkReview(p *Problem, pitfalls map[string]bool, add func(where, code, format string, args ...any)) {
	r := p.Review
	// The learner sees the id in the address bar, so it must not name the structure.
	if topic := strings.Split(p.ID, "."); len(topic) == 3 && (topic[1] == "change") != r.Change {
		add(p.ID, "E_SCHEMA", "review.change.<nnn> is the id of a change across files (review.change: %v)", r.Change)
	}
	if n := len(r.Summary.Choices); n < 3 || n > 4 {
		add(p.ID, "E_SCHEMA", "summary needs 3..4 choices, got %d", n)
	}
	if r.Summary.Answer < 0 || r.Summary.Answer >= len(r.Summary.Choices) {
		add(p.ID, "E_SCHEMA", "summary answer %d out of range", r.Summary.Answer)
	}
	switch {
	case len(r.Issues) == 0 && len(r.Clean) == 0:
		add(p.ID, "E_SCHEMA", "review needs at least one issue, or clean notes")
	case len(r.Issues) > 0 && len(r.Clean) > 0:
		add(p.ID, "E_SCHEMA", "review has both issues and clean notes")
	}
	mismatches := 0
	issueSet := map[string]bool{}
	for i, is := range r.Issues {
		issueSet[is.Pitfall] = true
		if !pitfalls[is.Pitfall] {
			add(p.ID, "E_REF", "issue names unknown pitfall %q", is.Pitfall)
		}
		switch is.Kind {
		case "mismatch":
			mismatches++
			if len(is.HiddenTests) == 0 {
				add(p.ID, "E_SCHEMA", "issues[%d]: mismatch needs hiddenTests", i)
			}
		case "practice":
			if len(is.HiddenTests) != 0 {
				add(p.ID, "E_SCHEMA", "issues[%d]: practice must not have hiddenTests", i)
			}
		default:
			add(p.ID, "E_SCHEMA", "issues[%d]: kind %q not one of mismatch|practice", i, is.Kind)
		}
	}
	if len(r.Issues) > 0 && mismatches == 0 {
		add(p.ID, "E_SCHEMA", "review needs at least one mismatch issue")
	}
	if !sameSet(issueSet, listedSet(p)) {
		add(p.ID, "E_SCHEMA", "pitfalls %v differ from the pitfalls named by issues", p.Pitfalls)
	}
}

func checkBrief(p *Problem, pitfalls map[string]bool, add func(where, code, format string, args ...any)) {
	conds := p.Brief.Conditions
	if len(conds) < 1 || len(conds) > 5 {
		add(p.ID, "E_SCHEMA", "brief needs 1..5 conditions, got %d", len(conds))
	}
	set := map[string]bool{}
	for _, c := range conds {
		set[c.Pitfall] = true
		if !pitfalls[c.Pitfall] {
			add(p.ID, "E_REF", "condition names unknown pitfall %q", c.Pitfall)
		}
	}
	if !sameSet(set, listedSet(p)) {
		add(p.ID, "E_SCHEMA", "pitfalls %v differ from the pitfalls named by conditions", p.Pitfalls)
	}
}

func sameSet(a, b map[string]bool) bool {
	if len(a) != len(b) {
		return false
	}
	for k := range a {
		if !b[k] {
			return false
		}
	}
	return true
}

func contains(s []string, v string) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}
