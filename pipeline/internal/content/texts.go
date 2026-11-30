package content

import "fmt"

// NamedText is a Text of a problem or catalog entry together with the stable
// key that names it in messages and translation requests.
type NamedText struct {
	Key  string
	Text *Text // points into the owner, so callers can fill it in
}

// ProblemTexts lists every Text of p. Keys are field paths such as "prompt",
// "quiz.explanation", "write.explanation", "review.issues[0].explanation".
func ProblemTexts(p *Problem) []NamedText {
	out := []NamedText{{"prompt", &p.Prompt}}
	if p.Quiz != nil {
		out = append(out, NamedText{"quiz.explanation", &p.Quiz.Explanation})
	}
	if p.Write != nil {
		out = append(out, NamedText{"write.explanation", &p.Write.Explanation})
	}
	if p.Review != nil {
		for i := range p.Review.Issues {
			out = append(out, NamedText{fmt.Sprintf("review.issues[%d].explanation", i), &p.Review.Issues[i].Explanation})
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
