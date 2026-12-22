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
	// Name is recorded as provenance, e.g. "claude-opus-5-6".
	Name() string
}

// ErrRefused is returned when the model refuses to answer.
var ErrRefused = errors.New("model refused")

// ErrSchemaEnforcement is returned when the model's output never matched the
// request's schema. The request itself is valid, so sending it again can work.
var ErrSchemaEnforcement = errors.New("model output never matched the schema")
