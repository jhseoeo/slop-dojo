package main

// follow goes along the route and stops the boat before shallow water.
func (c *Chart) follow(route []string, draft int) string {
	for _, spot := range route {
		if c.depths[spot] <= draft {
			return "stop before " + spot
		}
	}
	return "clear"
}
