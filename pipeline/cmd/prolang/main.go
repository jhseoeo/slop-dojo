// Command prolang generates, validates and approves learning problems.
package main

import (
	"fmt"
	"io"
	"os"
)

const usage = `usage: prolang <command> [flags] [args]

commands:
  validate [--root DIR] [--manifest FILE] [--json] [id...]
  approve  [--root DIR] [--manifest FILE] id...
  generate --type card|quiz|write|review --topic ID [--count N] [--attempts N]
           [--root DIR] [--manifest FILE]
  translate  (not implemented yet)

Flags must come before ids. --root defaults to <repo>/content/go and
--manifest to <repo>/toolchain/go/dist/go1.27.4/manifest.json, where <repo>
is the nearest parent directory containing .git.
`

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}

func run(args []string, stdout, stderr io.Writer) int {
	if len(args) > 0 {
		switch args[0] {
		case "validate":
			return runValidate(args[1:], stdout, stderr)
		case "approve":
			return runApprove(args[1:], stdout, stderr)
		case "generate":
			return runGenerate(args[1:], stdout, stderr)
		case "translate":
			fmt.Fprintf(stderr, "E_NOT_IMPLEMENTED: %s\n", args[0])
			return 1
		}
	}
	fmt.Fprint(stderr, usage)
	return 2
}
