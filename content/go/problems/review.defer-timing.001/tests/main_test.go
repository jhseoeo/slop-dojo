package main

import (
	"errors"
	"testing"
)

func TestRecount(t *testing.T) {
	stores := []*Store{{Name: "seoul", Stock: 40}, {Name: "busan", Stock: 25}}
	real := map[string]int{"seoul": 38, "busan": 27}
	err := recount(stores, func(name string) (int, error) { return real[name], nil })
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range stores {
		if s.Stock != real[s.Name] {
			t.Errorf("%s stock = %d, want %d", s.Name, s.Stock, real[s.Name])
		}
		if s.Paused {
			t.Errorf("%s is still paused", s.Name)
		}
	}
}

func TestRecountPausesStore(t *testing.T) {
	stores := map[string]*Store{"seoul": {Name: "seoul"}, "busan": {Name: "busan"}}
	err := recount([]*Store{stores["seoul"], stores["busan"]}, func(name string) (int, error) {
		if !stores[name].Paused {
			t.Errorf("%s takes orders during its count", name)
		}
		return 38, nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

func TestRecountFails(t *testing.T) {
	stores := []*Store{{Name: "seoul", Stock: 40}, {Name: "busan", Stock: 25}}
	err := recount(stores, func(name string) (int, error) {
		if name == "busan" {
			return 0, errors.New("no answer")
		}
		return 38, nil
	})
	if err == nil {
		t.Error("want an error when a store does not answer")
	}
	for _, s := range stores {
		if s.Paused {
			t.Errorf("%s is still paused", s.Name)
		}
	}
}
