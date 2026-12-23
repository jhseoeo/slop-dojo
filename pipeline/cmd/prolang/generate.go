package main

import (
	"flag"
	"fmt"
	"io"

	"prolang/internal/generate"
	"prolang/internal/llm"
)

// newModel builds the model generate talks to; tests replace it with a fake.
var newModel = llm.NewAnthropic

// runGenerate asks the model for new candidate problems and writes the ones
// that pass validation. Exit 1 if none was written.
func runGenerate(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("generate", flag.ContinueOnError)
	fs.SetOutput(stderr)
	fs.Usage = func() {
		fmt.Fprintln(stderr, "usage: prolang generate --type card|quiz|write|review --topic ID [--count N] [--attempts N] [--root DIR] [--manifest FILE]")
		fs.PrintDefaults()
	}
	var cf commonFlags
	cf.register(fs)
	var opt generate.Options
	fs.StringVar(&opt.Type, "type", "", "problem type: card, quiz, write or review")
	fs.StringVar(&opt.Topic, "topic", "", "pitfall id (review) or concept/pitfall id")
	fs.IntVar(&opt.Count, "count", 1, "number of problems to generate")
	fs.IntVar(&opt.Attempts, "attempts", 3, "max model attempts per problem")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	var bad string
	switch {
	case fs.NArg() > 0:
		bad = fmt.Sprintf("unexpected arguments %q", fs.Args())
	case generate.ResponseSchema(opt.Type) == nil:
		bad = fmt.Sprintf("--type %q: want card, quiz, write or review", opt.Type)
	case opt.Topic == "":
		bad = "--topic is required"
	case opt.Count < 1:
		bad = "--count must be at least 1"
	case opt.Attempts < 1:
		bad = "--attempts must be at least 1"
	}
	if bad != "" {
		fmt.Fprintln(stderr, "error:", bad)
		fs.Usage()
		return 2
	}

	s, err := cf.open()
	if err != nil {
		fmt.Fprintln(stderr, "error:", err)
		return 1
	}
	if s.env.Lang != "go" { // the prompts and the file rules it checks are Go's
		fmt.Fprintf(stderr, "error: generate only writes Go problems, not %s\n", s.env.Lang)
		return 1
	}
	ctx, stop := interruptContext()
	defer stop()
	out, err := generate.Generate(ctx, newModel(), s.cat, s.env, cf.root, opt)

	human := map[string]bool{}
	for _, id := range out.HumanReview {
		human[id] = true
	}
	for _, id := range out.Written {
		if human[id] {
			fmt.Fprintf(stdout, "WROTE %s (needs human review)\n", id)
		} else {
			fmt.Fprintf(stdout, "WROTE %s\n", id)
		}
	}
	for _, f := range out.Failed {
		fmt.Fprintf(stdout, "FAILED candidate %d: %s\n", f.Attempt, f.Reason)
	}
	fmt.Fprintf(stdout, "%d written, %d failed\n", len(out.Written), len(out.Failed))
	if err != nil {
		fmt.Fprintln(stderr, "error:", err)
		return 1
	}
	if len(out.Written) == 0 {
		return 1
	}
	return 0
}
