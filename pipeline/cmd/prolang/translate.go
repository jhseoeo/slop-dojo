package main

import (
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"

	"prolang/internal/content"
	"prolang/internal/translate"
)

// runTranslate fills missing English: the named problems (default: every
// problem with a missing en), or with --catalog the concept, pitfall and unit
// texts. A failure is reported per item and the rest continue; exit 1 if any
// failed.
func runTranslate(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("translate", flag.ContinueOnError)
	fs.SetOutput(stderr)
	fs.Usage = func() {
		fmt.Fprintln(stderr, "usage: prolang translate [--root DIR] [--catalog] [id...]  (flags before ids)")
		fs.PrintDefaults()
	}
	var root string
	var catalog bool
	fs.StringVar(&root, "root", "", "content directory (default <repo>/content/go)")
	fs.BoolVar(&catalog, "catalog", false, "translate concept, pitfall and unit texts instead of problems")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if catalog && fs.NArg() > 0 {
		fmt.Fprintln(stderr, "error: --catalog takes no problem ids")
		fs.Usage()
		return 2
	}
	if root == "" {
		wd, err := os.Getwd()
		if err == nil {
			var repo string
			if repo, err = findRepoRoot(wd); err == nil {
				root = filepath.Join(repo, "content", "go")
			}
		}
		if err != nil {
			fmt.Fprintln(stderr, "error:", err)
			return 1
		}
	}
	if base := filepath.Base(root); base == "typescript" || base == "python" { // the prompt is about Go terms
		fmt.Fprintln(stderr, "error: translate only knows Go content so far")
		return 1
	}
	ctx, stop := interruptContext()
	defer stop()

	if catalog {
		if err := translate.TranslateCatalogTexts(ctx, newModel(), root); err != nil {
			fmt.Fprintf(stdout, "FAILED catalog: %v\n", err)
			return 1
		}
		fmt.Fprintln(stdout, "TRANSLATED catalog")
		return 0
	}

	cat, err := content.Load(root)
	if err != nil {
		fmt.Fprintln(stderr, "error:", err)
		return 1
	}
	byID := map[string]*content.Problem{}
	for _, p := range cat.Problems {
		byID[p.ID] = p
	}
	ids := fs.Args()
	if len(ids) == 0 {
		for _, p := range cat.Problems {
			if translate.Pending(p) > 0 {
				ids = append(ids, p.ID)
			}
		}
	}
	m := newModel()
	code := 0
	for _, id := range ids {
		p, ok := byID[id]
		if !ok {
			fmt.Fprintf(stdout, "FAILED %s: unknown problem id\n", id)
			code = 1
			continue
		}
		if ctx.Err() != nil {
			fmt.Fprintf(stdout, "FAILED %s: %v\n", id, ctx.Err())
			code = 1
			continue
		}
		if translate.Pending(p) == 0 {
			fmt.Fprintf(stdout, "SKIPPED %s (nothing to translate)\n", id)
			continue
		}
		if err := translate.Translate(ctx, m, p); err != nil {
			fmt.Fprintf(stdout, "FAILED %s: %v\n", id, err)
			code = 1
			continue
		}
		fmt.Fprintf(stdout, "TRANSLATED %s\n", id)
	}
	return code
}
