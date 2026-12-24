package main

import "sync"

// Chart is the depth of the water at each spot, in meters.
type Chart struct {
	mu     sync.Mutex
	depths map[string]int
}

func (c *Chart) lay(sheet map[string]int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for spot, depth := range sheet {
		c.depths[spot] = depth
	}
}
