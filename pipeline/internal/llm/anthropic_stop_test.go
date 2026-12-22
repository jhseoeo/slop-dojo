package llm

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	anthropic "github.com/anthropics/anthropic-sdk-go/v2"
	"github.com/anthropics/anthropic-sdk-go/v2/option"
)

// Only end_turn carries a usable reply, even when the text happens to parse.
func TestJSONFromMessageStopReasons(t *testing.T) {
	for _, tc := range []struct {
		name, in string
		want     error // nil: any error will do
	}{
		{"schema failure, empty content", `{"stop_reason":"schema_enforcement_failed","stop_details":null,"content":[]}`, ErrSchemaEnforcement},
		{"schema failure, cut JSON", `{"stop_reason":"schema_enforcement_failed","content":[{"type":"text","text":"{\"a\":"}]}`, ErrSchemaEnforcement},
		{"schema failure, valid JSON", `{"stop_reason":"schema_enforcement_failed","content":[{"type":"text","text":"{\"a\":1}"}]}`, ErrSchemaEnforcement},
		{"context window", `{"stop_reason":"model_context_window_exceeded","content":[{"type":"text","text":"{\"a\":1}"}]}`, nil},
		{"unknown reason", `{"stop_reason":"something_new","content":[{"type":"text","text":"{\"a\":1}"}]}`, nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var msg anthropic.BetaMessage
			if err := json.Unmarshal([]byte(tc.in), &msg); err != nil {
				t.Fatal(err)
			}
			got, err := jsonFromMessage(&msg)
			if err == nil || got != nil {
				t.Fatalf("got %s, %v; want an error and no reply", got, err)
			}
			if tc.want != nil && !errors.Is(err, tc.want) {
				t.Fatalf("err = %v, want %v", err, tc.want)
			}
			if tc.want == nil && !strings.Contains(err.Error(), string(msg.StopReason)) {
				t.Fatalf("err %v does not name stop_reason %q", err, msg.StopReason)
			}
		})
	}
}

// On a stream the stop reason arrives in message_delta. The server is local:
// no real API call is made.
func TestCompleteStreamSchemaEnforcementFailed(t *testing.T) {
	events := []struct{ name, data string }{
		{"message_start", `{"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","model":"claude-opus-5-6","content":[],"stop_reason":null,"usage":{"input_tokens":1,"output_tokens":1}}}`},
		{"content_block_start", `{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}`},
		{"content_block_delta", `{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"{\"a\":"}}`},
		{"content_block_stop", `{"type":"content_block_stop","index":0}`},
		{"message_delta", `{"type":"message_delta","delta":{"stop_reason":"schema_enforcement_failed","stop_sequence":null},"usage":{"output_tokens":5}}`},
		{"message_stop", `{"type":"message_stop"}`},
	}
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		w.Header().Set("Content-Type", "text/event-stream")
		for _, e := range events {
			fmt.Fprintf(w, "event: %s\ndata: %s\n\n", e.name, e.data)
		}
	}))
	defer srv.Close()

	c := &anthropicClient{client: anthropic.NewClient(option.WithBaseURL(srv.URL), option.WithAPIKey("test"))}
	got, err := c.Complete(context.Background(), Request{User: "u", Schema: map[string]any{"type": "object"}})
	if !errors.Is(err, ErrSchemaEnforcement) || got != nil {
		t.Fatalf("got %s, %v; want ErrSchemaEnforcement", got, err)
	}
	if calls != 1 {
		t.Fatalf("%d requests, want 1: resending is the caller's decision", calls)
	}
}
