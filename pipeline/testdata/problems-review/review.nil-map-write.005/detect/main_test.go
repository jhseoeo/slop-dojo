package main

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestAdd(t *testing.T) {
	c := &Counts{}
	c.Add("a")
	require.Equal(t, 1, c.m["a"])
}
