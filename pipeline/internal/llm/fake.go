package llm

import (
	"context"
	"encoding/json"
	"errors"
	"sync"
)

// FakeStep is one scripted reply: Err if non-nil, else Resp.
type FakeStep struct {
	Resp json.RawMessage
	Err  error
}

// Fake is a scripted Model for tests. Safe for concurrent use.
type Fake struct {
	mu       sync.Mutex
	steps    []FakeStep
	always   error
	requests []Request
}

// NewFake returns responses in order; once they run out it errors.
func NewFake(responses ...json.RawMessage) *Fake {
	steps := make([]FakeStep, len(responses))
	for i, r := range responses {
		steps[i] = FakeStep{Resp: r}
	}
	return &Fake{steps: steps}
}

// NewFakeSteps consumes steps in order; once they run out it errors.
func NewFakeSteps(steps ...FakeStep) *Fake {
	return &Fake{steps: append([]FakeStep(nil), steps...)}
}

// NewFakeErr returns err on every call.
func NewFakeErr(err error) *Fake { return &Fake{always: err} }

func (f *Fake) Name() string { return "fake" }

func (f *Fake) Complete(_ context.Context, req Request) (json.RawMessage, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.requests = append(f.requests, req)
	if f.always != nil {
		return nil, f.always
	}
	if len(f.steps) == 0 {
		return nil, errors.New("fake model: no responses left")
	}
	s := f.steps[0]
	f.steps = f.steps[1:]
	if s.Err != nil {
		return nil, s.Err
	}
	return s.Resp, nil
}

// Requests returns a copy of every request received, including failed ones.
func (f *Fake) Requests() []Request {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]Request(nil), f.requests...)
}
