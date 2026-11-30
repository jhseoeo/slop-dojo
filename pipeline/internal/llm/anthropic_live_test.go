package llm

import (
	"context"
	"encoding/json"
	"os"
	"testing"
	"time"
)

func TestAnthropicLive(t *testing.T) {
	if os.Getenv("PROLANG_LIVE") != "1" {
		t.Skip("set PROLANG_LIVE=1 to call the real API")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	out, err := NewAnthropic().Complete(ctx, Request{
		System: "Answer briefly.",
		User:   "What is 2+2? Reply with the answer as text.",
		Schema: map[string]any{
			"type":                 "object",
			"properties":           map[string]any{"answer": map[string]any{"type": "string"}},
			"required":             []string{"answer"},
			"additionalProperties": false,
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	var v struct{ Answer string }
	if err := json.Unmarshal(out, &v); err != nil || v.Answer == "" {
		t.Fatalf("bad output %s: %v", out, err)
	}
}
