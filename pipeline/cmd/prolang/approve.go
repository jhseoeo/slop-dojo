package main

import (
	"flag"
	"fmt"
	"io"

	"prolang/internal/content"
)

// runApprove marks problems approved after the full validation (with English
// text required). A problem needing human review (every review and brief) can be
// approved: running approve is the human review. Nothing is written for a
// refused problem.
func runApprove(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("approve", flag.ContinueOnError)
	fs.SetOutput(stderr)
	fs.Usage = func() {
		fmt.Fprintln(stderr, "usage: prolang approve [--lang LANG] [--root DIR] [--manifest FILE] id...  (flags before ids)")
		fs.PrintDefaults()
	}
	var cf commonFlags
	cf.register(fs)
	if err := fs.Parse(args); err != nil {
		return 2
	}
	ids := fs.Args()
	if len(ids) == 0 {
		fs.Usage()
		return 2
	}

	s, err := cf.open()
	if err != nil {
		fmt.Fprintln(stderr, "error:", err)
		return 1
	}
	refErrs := s.refErrorsFor(ids)
	ctx, stop := interruptContext()
	defer stop()
	code := 0
	for _, id := range ids {
		p, ok := s.byID[id]
		if !ok {
			fmt.Fprintf(stdout, "REFUSED %s\n  unknown problem id\n", id)
			code = 1
			continue
		}
		var reasons []string
		for _, e := range refErrs {
			if e.Where == id {
				reasons = append(reasons, e.Code+" "+e.Detail)
			}
		}
		for _, f := range s.check(ctx, p, true).Findings {
			reasons = append(reasons, f.Code+" "+f.Message)
		}
		if ctx.Err() != nil { // a killed check proves nothing; approve nothing more
			fmt.Fprintf(stderr, "error: interrupted; %s and later ids not approved\n", id)
			return 1
		}
		if len(reasons) == 0 {
			p.Status = "approved"
			if err := content.SaveProblem(p); err != nil {
				reasons = append(reasons, "save failed: "+err.Error())
			}
		}
		if len(reasons) > 0 {
			fmt.Fprintf(stdout, "REFUSED %s\n", id)
			for _, r := range reasons {
				fmt.Fprintf(stdout, "  %s\n", r)
			}
			code = 1
			continue
		}
		fmt.Fprintf(stdout, "APPROVED %s\n", id)
	}
	return code
}
