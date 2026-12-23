package validate

import (
	"context"
	"errors"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// op is one thing a validator asks of a language's tools. The rules in this
// package say when each is needed and what its outcome means; lang_go.go and
// lang_node.go say which command it is.
type op int

const (
	opRun          op = iota // run the program
	opBuild                  // the code compiles
	opCompileTests           // the code compiles together with the tests; none runs
	opTest                   // run the tests
	opTestResults            // run the tests and tell which failed (toolResult.Failed)
	opTestStrict             // run the tests with the check that catches unsafe concurrency
	opVet                    // the checks a team runs on every change
	opLint                   // further lint, for fixed/ only
)

// language is what differs between the languages of the content.
type language interface {
	ext() string            // source files end in this
	isTest(string) bool     // whether a file with this name holds tests
	testFile() string       // what such a name looks like, for messages
	label(o op) string      // the command's name in messages
	lintOps() []op          // fixed/ must be silent under these, in order
	vetsCode() bool         // a review's code/ must pass opVet too
	testDecl(string) string // how a test with this name is declared, for messages
	checkFiles(ctx context.Context, env Env, p *content.Problem, c dirCheck, files map[string][]byte) []Finding
	run(ctx context.Context, env Env, files map[string][]byte, o op) (toolResult, error)
	// testContract checks the rules the browser runner has for the tests it shows.
	testContract(ctx context.Context, code, tests map[string][]byte) error
	testNames(ctx context.Context, tests map[string][]byte) (map[string]bool, error)
	printed(r toolResult) string // what the code printed during opTestResults
}

func (e Env) lang() language {
	switch e.Lang {
	case "typescript":
		return tsLang
	case "python":
		return pyLang
	}
	return goLang{}
}

type toolResult struct {
	gotool.CmdResult
	Failed map[string]bool // opTestResults: names of the tests that failed
}

// errTool means the tools themselves broke, which says nothing about the code.
var errTool = errors.New("the language tools failed")

// toolIn runs op on files in a fresh directory. A non-nil finding means it
// could not be run at all.
func toolIn(ctx context.Context, env Env, p *content.Problem, dir string, files map[string][]byte, o op) (toolResult, *Finding) {
	res, err := env.lang().run(ctx, env, files, o)
	if err != nil {
		code := "E_SCHEMA"
		if errors.Is(err, errTool) {
			code = "E_TOOL"
		}
		return toolResult{}, &Finding{p.ID, code, dir + "/: " + err.Error()}
	}
	return res, nil
}
