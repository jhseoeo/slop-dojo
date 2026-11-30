package llm

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	anthropic "github.com/anthropics/anthropic-sdk-go/v2"
)

func TestFakeReturnsInOrder(t *testing.T) {
	f := NewFake(json.RawMessage(`{"a":1}`), json.RawMessage(`{"a":2}`))
	for _, want := range []string{`{"a":1}`, `{"a":2}`} {
		got, err := f.Complete(context.Background(), Request{})
		if err != nil || string(got) != want {
			t.Fatalf("got %s, %v; want %s", got, err, want)
		}
	}
	if _, err := f.Complete(context.Background(), Request{}); err == nil {
		t.Fatal("exhausted fake should error")
	}
}

func TestFakeRecordsRequests(t *testing.T) {
	f := NewFakeErr(errors.New("boom"))
	r := Request{System: "s", User: "u", Schema: map[string]any{"type": "object"}}
	f.Complete(context.Background(), r)
	got := f.Requests()
	if len(got) != 1 || got[0].System != "s" || got[0].User != "u" {
		t.Fatalf("requests = %+v", got)
	}
	if f.Name() != "fake" {
		t.Fatalf("name = %q", f.Name())
	}
}

func TestFakeErr(t *testing.T) {
	want := errors.New("boom")
	f := NewFakeErr(want)
	for i := 0; i < 2; i++ {
		if _, err := f.Complete(context.Background(), Request{}); !errors.Is(err, want) {
			t.Fatalf("call %d err = %v", i, err)
		}
	}
}

func TestFakeSteps(t *testing.T) {
	boom := errors.New("boom")
	f := NewFakeSteps(FakeStep{Resp: json.RawMessage(`1`)}, FakeStep{Err: boom}, FakeStep{Resp: json.RawMessage(`3`)})
	if got, err := f.Complete(context.Background(), Request{User: "a"}); err != nil || string(got) != "1" {
		t.Fatalf("step1 %s %v", got, err)
	}
	if _, err := f.Complete(context.Background(), Request{User: "b"}); !errors.Is(err, boom) {
		t.Fatalf("step2 err %v", err)
	}
	if got, err := f.Complete(context.Background(), Request{User: "c"}); err != nil || string(got) != "3" {
		t.Fatalf("step3 %s %v", got, err)
	}
	if _, err := f.Complete(context.Background(), Request{}); err == nil {
		t.Fatal("exhausted should error")
	}
	if n := len(f.Requests()); n != 4 {
		t.Fatalf("requests = %d, want 4 (errors included)", n)
	}
}

func TestJSONFromMessage(t *testing.T) {
	parse := func(s string) *anthropic.BetaMessage {
		var m anthropic.BetaMessage
		if err := json.Unmarshal([]byte(s), &m); err != nil {
			t.Fatal(err)
		}
		return &m
	}
	got, err := jsonFromMessage(parse(`{"stop_reason":"end_turn","content":[{"type":"text","text":"{\"a\":"},{"type":"text","text":"1}"},{"type":"thinking"}]}`))
	if err != nil || string(got) != `{"a":1}` {
		t.Fatalf("got %s, %v", got, err)
	}
	if _, err := jsonFromMessage(parse(`{"stop_reason":"refusal","content":[]}`)); !errors.Is(err, ErrRefused) {
		t.Fatalf("refusal err = %v", err)
	}
	if _, err := jsonFromMessage(parse(`{"stop_reason":"max_tokens","content":[{"type":"text","text":"{\"a\""}]}`)); err == nil {
		t.Fatal("max_tokens should error")
	}
	_, err = jsonFromMessage(parse(`{"stop_reason":"end_turn","content":[{"type":"text","text":"not json"}]}`))
	if err == nil || !strings.Contains(err.Error(), "not json") {
		t.Fatalf("invalid json err = %v", err)
	}
}
