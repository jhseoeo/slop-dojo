// Package llm defines the model interface the content pipeline talks to,
// with an Anthropic implementation and a fake for tests.
package llm

import (
	"context"
	"encoding/json"
	"errors"
)

// Request is one structured-output call.
type Request struct {
	System string
	User   string
	Schema map[string]any // JSON Schema (object); the reply is one JSON value following it.
}

// Model completes a Request with a JSON value.
type Model interface {
	Complete(ctx context.Context, req Request) (json.RawMessage, error)
	// Name is recorded as provenance, e.g. "claude-opus-5-5".
	Name() string
}

// ErrRefused is returned when the model refuses to answer.
var ErrRefused = errors.New("model refused")
