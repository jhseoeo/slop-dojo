package main

import "testing"

func TestRecountPausesOneStoreAtATime(t *testing.T) {
	stores := []*Store{{Name: "seoul"}, {Name: "busan"}, {Name: "jeju"}}
	err := recount(stores, func(name string) (int, error) {
		for _, s := range stores {
			if s.Name != name && s.Paused {
				t.Errorf("%s is paused while counting %s", s.Name, name)
			}
		}
		return 10, nil
	})
	if err != nil {
		t.Fatal(err)
	}
}
