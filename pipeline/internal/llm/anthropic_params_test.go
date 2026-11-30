package llm

import (
	"encoding/json"
	"reflect"
	"testing"

	anthropic "github.com/anthropics/anthropic-sdk-go/v2"
)

func TestBuildParamsWireShape(t *testing.T) {
	schema := map[string]any{"type": "object", "properties": map[string]any{"a": map[string]any{"type": "string"}}}
	p := buildParams(Request{System: "sys", User: "usr", Schema: schema})
	raw, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	if m["model"] != "claude-opus-5-5" || m["max_tokens"] != float64(64000) {
		t.Fatalf("model/max_tokens: %v %v", m["model"], m["max_tokens"])
	}
	if m["fallbacks"] != "default" {
		t.Fatalf("fallbacks = %v", m["fallbacks"])
	}
	if _, ok := m["thinking"]; ok {
		t.Fatal("thinking must be unset")
	}
	if _, ok := m["stream"]; ok {
		t.Fatal("stream is set by NewStreaming, not by buildParams")
	}
	oc, _ := m["output_config"].(map[string]any)
	if oc["effort"] != "high" {
		t.Fatalf("effort = %v", oc["effort"])
	}
	f, _ := oc["format"].(map[string]any)
	// The SDK may add additionalProperties:false; the request's own keys must survive.
	fs, _ := f["schema"].(map[string]any)
	if f["type"] != "json_schema" || fs["type"] != "object" || !reflect.DeepEqual(fs["properties"], map[string]any{"a": map[string]any{"type": "string"}}) {
		t.Fatalf("format = %v", f)
	}
	sys, _ := m["system"].([]any)
	if len(sys) != 1 || sys[0].(map[string]any)["text"] != "sys" {
		t.Fatalf("system = %v", m["system"])
	}
	msgs, _ := m["messages"].([]any)
	if len(msgs) != 1 {
		t.Fatalf("messages = %v", m["messages"])
	}
	um := msgs[0].(map[string]any)
	c := um["content"].([]any)
	if um["role"] != "user" || len(c) != 1 || c[0].(map[string]any)["text"] != "usr" {
		t.Fatalf("user message = %v", um)
	}
	if !reflect.DeepEqual(p.Betas, []anthropic.AnthropicBeta{anthropic.AnthropicBetaServerSideFallback2026_07_01}) {
		t.Fatalf("betas = %v", p.Betas)
	}
	if string(p.Betas[0]) != "server-side-fallback-2026-07-01" {
		t.Fatalf("beta = %s", p.Betas[0])
	}
}

func TestJSONFromMessageDropsPreFallbackText(t *testing.T) {
	var msg anthropic.BetaMessage
	in := `{"stop_reason":"end_turn","content":[{"type":"text","text":"{\"old\":"},{"type":"fallback"},{"type":"text","text":"{\"new\":"},{"type":"text","text":"1}"}]}`
	if err := json.Unmarshal([]byte(in), &msg); err != nil {
		t.Fatal(err)
	}
	got, err := jsonFromMessage(&msg)
	if err != nil || string(got) != `{"new":1}` {
		t.Fatalf("got %s, %v", got, err)
	}
}
