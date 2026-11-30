// Command prolang generates and validates learning problems.
package main

import (
	"fmt"
	"io"
	"os"
)

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}

func run(args []string, stdout, stderr io.Writer) int {
	if len(args) > 0 {
		switch args[0] {
		case "validate", "approve", "generate", "translate":
			fmt.Fprintf(stderr, "E_NOT_IMPLEMENTED: %s\n", args[0])
			return 1
		}
	}
	fmt.Fprintln(stderr, "usage: prolang validate|approve|generate|translate [flags]")
	return 2
}
