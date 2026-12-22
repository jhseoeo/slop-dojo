package main

import (
	"errors"
	"testing"
)

func TestAddGiftWrap(t *testing.T) {
	var o Order
	addItem(&o, "mug", 12000)
	addItem(&o, "pen", 3000)
	addItem(&o, "notebook", 5000)
	if err := addGiftWrap(&o, "mug", 1500); err != nil {
		t.Fatal(err)
	}
	if !o.Items[0].Gift {
		t.Error("mug is not marked as a gift")
	}
	if o.Items[1].Gift || o.Items[2].Gift {
		t.Error("only the mug should be marked as a gift")
	}
	if len(o.Items) != 4 || total(o) != 21500 {
		t.Errorf("got %d lines, total %d; want 4 lines, total 21500", len(o.Items), total(o))
	}
}

func TestAddGiftWrapNoItem(t *testing.T) {
	var o Order
	addItem(&o, "mug", 12000)
	if err := addGiftWrap(&o, "pen", 1500); !errors.Is(err, ErrNoItem) {
		t.Errorf("err = %v, want ErrNoItem", err)
	}
	if len(o.Items) != 1 {
		t.Errorf("got %d lines, want 1", len(o.Items))
	}
}
