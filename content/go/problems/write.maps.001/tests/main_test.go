package main

import (
	"reflect"
	"testing"
)

func TestGroupByLen(t *testing.T) {
	got := GroupByLen([]string{"go", "map", "is", "nil", "chan"})
	want := map[int][]string{2: {"go", "is"}, 3: {"map", "nil"}, 4: {"chan"}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("GroupByLen(go map is nil chan) = %v, want %v", got, want)
	}
}

func TestGroupByLenKeepsDuplicates(t *testing.T) {
	got := GroupByLen([]string{"b", "a", "b"})
	want := map[int][]string{1: {"b", "a", "b"}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("GroupByLen(b a b) = %v, want %v", got, want)
	}
}

func TestGroupByLenEmptyIsUsable(t *testing.T) {
	got := GroupByLen(nil)
	if got == nil {
		t.Fatal("GroupByLen(nil) returned a nil map; want an empty map the caller can add to")
	}
	if len(got) != 0 {
		t.Errorf("GroupByLen(nil) = %v, want an empty map", got)
	}
}
