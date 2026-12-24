package main

// Chart is the depth of the water at each spot, in meters.
type Chart struct {
	depths map[string]int
}

func (c *Chart) lay(sheet map[string]int) {
	for spot, depth := range sheet {
		c.depths[spot] = depth
	}
}
