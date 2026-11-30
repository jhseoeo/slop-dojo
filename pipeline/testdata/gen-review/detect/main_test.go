package main

import (
	"runtime"
	"testing"
	"time"
)

func TestFirstResultLeavesNoGoroutines(t *testing.T) {
	before := runtime.NumGoroutine()
	if got := firstResult([]string{"a", "b", "c"}); got == "" {
		t.Fatal("empty result")
	}
	deadline := time.Now().Add(time.Second)
	for runtime.NumGoroutine() > before {
		if time.Now().After(deadline) {
			t.Fatalf("%d goroutines still blocked after firstResult returned", runtime.NumGoroutine()-before)
		}
		time.Sleep(10 * time.Millisecond)
	}
}
