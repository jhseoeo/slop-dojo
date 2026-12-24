package content

import "fmt"

// NamedText is a Text of a problem or catalog entry together with the stable
// key that names it in messages and translation requests.
type NamedText struct {
	Key  string
	Text *Text // points into the owner, so callers can fill it in
}

// ProblemTexts lists every Text of p. Keys are field paths such as "prompt",
// "quiz.explanation", "write.explanation", "review.issues[0].instruction", "brief.conditions[0].text".
func ProblemTexts(p *Problem) []NamedText {
	out := []NamedText{{"prompt", &p.Prompt}}
	if p.Quiz != nil {
		out = append(out, NamedText{"quiz.explanation", &p.Quiz.Explanation})
	}
	if p.Write != nil {
		out = append(out, NamedText{"write.explanation", &p.Write.Explanation})
	}
	if p.Review != nil {
		r := p.Review
		out = append(out, NamedText{"review.request", &r.Request})
		for i := range r.Summary.Choices {
			out = append(out, NamedText{fmt.Sprintf("review.summary.choices[%d]", i), &r.Summary.Choices[i]})
		}
		out = append(out, NamedText{"review.summary.explanation", &r.Summary.Explanation})
		for i := range r.Issues {
			out = append(out,
				NamedText{fmt.Sprintf("review.issues[%d].explanation", i), &r.Issues[i].Explanation},
				NamedText{fmt.Sprintf("review.issues[%d].instruction", i), &r.Issues[i].Instruction})
			if note := r.Issues[i].GradingNote; note != nil {
				out = append(out, NamedText{fmt.Sprintf("review.issues[%d].gradingNote", i), note})
			}
			if tr := r.Issues[i].Trace; tr != nil {
				out = append(out, NamedText{fmt.Sprintf("review.issues[%d].trace", i), tr})
			}
			if ex := r.Issues[i].Example; ex != nil {
				for k := range ex.Steps {
					out = append(out, NamedText{fmt.Sprintf("review.issues[%d].example.steps[%d].does", i, k), &ex.Steps[k].Does})
				}
			}
		}
		for i := range r.Clean {
			out = append(out, NamedText{fmt.Sprintf("review.clean[%d].explanation", i), &r.Clean[i].Explanation})
		}
	}
	if p.Brief != nil {
		out = append(out, NamedText{"brief.request", &p.Brief.Request})
		for i := range p.Brief.Conditions {
			out = append(out,
				NamedText{fmt.Sprintf("brief.conditions[%d].text", i), &p.Brief.Conditions[i].Text},
				NamedText{fmt.Sprintf("brief.conditions[%d].explanation", i), &p.Brief.Conditions[i].Explanation})
			if note := p.Brief.Conditions[i].GradingNote; note != nil {
				out = append(out, NamedText{fmt.Sprintf("brief.conditions[%d].gradingNote", i), note})
			}
		}
	}
	return out
}

// CatalogTexts lists the translatable Texts of the catalog files: concept
// names, pitfall names and summaries, unit titles. Keys use ids, e.g.
// "concepts[maps].name", "pitfalls[nil-map-write].summary", "units[basics].title".
func CatalogTexts(c *Catalog) []NamedText {
	var out []NamedText
	for i := range c.Concepts {
		x := &c.Concepts[i]
		out = append(out, NamedText{fmt.Sprintf("concepts[%s].name", x.ID), &x.Name})
	}
	for i := range c.Pitfalls {
		x := &c.Pitfalls[i]
		out = append(out,
			NamedText{fmt.Sprintf("pitfalls[%s].name", x.ID), &x.Name},
			NamedText{fmt.Sprintf("pitfalls[%s].summary", x.ID), &x.Summary})
	}
	for i := range c.Curriculum.Units {
		x := &c.Curriculum.Units[i]
		out = append(out, NamedText{fmt.Sprintf("units[%s].title", x.ID), &x.Title})
	}
	return out
}
