package llm

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	anthropic "github.com/anthropics/anthropic-sdk-go/v2"
)

const (
	anthropicModelID   anthropic.Model = "claude-opus-5-6" // the pinned SDK has no constant for it
	anthropicMaxTokens                 = 64000             // shared with adaptive thinking at effort high
	excerptLen                         = 200

	// Not in the pinned SDK either. Sent with HTTP 200 by models after Claude
	// 5.5; the content can be empty or cut short.
	stopReasonSchemaEnforcementFailed anthropic.BetaStopReason = "schema_enforcement_failed"
)

type anthropicClient struct {
	client anthropic.Client
}

// NewAnthropic returns a Model backed by the Claude API. Authentication
// follows the SDK defaults (ANTHROPIC_API_KEY, else the `ant auth login` profile).
func NewAnthropic() Model {
	return &anthropicClient{client: anthropic.NewClient()}
}

func (a *anthropicClient) Name() string { return string(anthropicModelID) }

func (a *anthropicClient) Complete(ctx context.Context, req Request) (json.RawMessage, error) {
	// Streamed: the SDK requires streaming for a max_tokens this large.
	stream := a.client.Beta.Messages.NewStreaming(ctx, buildParams(req))
	defer stream.Close()
	var msg anthropic.BetaMessage
	for stream.Next() {
		if err := msg.Accumulate(stream.Current()); err != nil {
			return nil, fmt.Errorf("anthropic stream: %w", err)
		}
	}
	if err := stream.Err(); err != nil {
		return nil, fmt.Errorf("anthropic request: %w", err)
	}
	return jsonFromMessage(&msg)
}

// buildParams assembles the wire request for req.
func buildParams(req Request) anthropic.BetaMessageNewParams {
	params := anthropic.BetaMessageNewParams{
		Model:     anthropicModelID,
		MaxTokens: anthropicMaxTokens,
		Messages: []anthropic.BetaMessageParam{
			anthropic.NewBetaUserMessage(anthropic.NewBetaTextBlock(req.User)),
		},
		OutputConfig: anthropic.BetaOutputConfigParam{
			Effort: anthropic.BetaOutputConfigEffortHigh,
			Format: anthropic.BetaJSONSchemaOutputFormat(req.Schema),
		},
		Fallbacks: anthropic.BetaFallbacksParamOfDefault(),
		Betas:     []anthropic.AnthropicBeta{anthropic.AnthropicBetaServerSideFallback2026_07_01},
	}
	if req.System != "" {
		params.System = []anthropic.BetaTextBlockParam{{Text: req.System}}
	}
	return params
}

// jsonFromMessage turns a response into the JSON value it carries.
// stop_reason is checked before any content is read: only end_turn carries a
// complete reply.
func jsonFromMessage(msg *anthropic.BetaMessage) (json.RawMessage, error) {
	switch msg.StopReason {
	case anthropic.BetaStopReasonEndTurn:
	case stopReasonSchemaEnforcementFailed:
		return nil, fmt.Errorf("%w (stop_reason=%q)", ErrSchemaEnforcement, msg.StopReason)
	case anthropic.BetaStopReasonRefusal:
		d := msg.StopDetails
		if d.Category != "" || d.Explanation != "" {
			return nil, fmt.Errorf("%w (category=%q: %s)", ErrRefused, d.Category, d.Explanation)
		}
		return nil, ErrRefused
	case anthropic.BetaStopReasonMaxTokens:
		return nil, fmt.Errorf("response truncated at max_tokens (%d)", anthropicMaxTokens)
	default:
		return nil, fmt.Errorf("model stopped early (stop_reason=%q)", msg.StopReason)
	}
	// A "fallback" block marks where the declining model's output ends and the
	// fallback model's begins: drop everything gathered before it.
	var sb strings.Builder
	for _, b := range msg.Content {
		switch b.Type {
		case "fallback":
			sb.Reset()
		case "text":
			sb.WriteString(b.Text)
		}
	}
	text := strings.TrimSpace(sb.String())
	if !json.Valid([]byte(text)) {
		return nil, fmt.Errorf("model reply is not valid JSON: %s", clip(text))
	}
	return json.RawMessage(text), nil
}

func clip(s string) string {
	r := []rune(s)
	if len(r) <= excerptLen {
		return s
	}
	return string(r[:excerptLen]) + "..."
}
