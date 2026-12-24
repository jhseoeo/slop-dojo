package main

// follow goes along the route and stops the boat before shallow water.
func (c *Chart) follow(route []string) string {
	for _, spot := range route {
		if c.depths[spot] <= 3 {
			return "stop before " + spot
		}
	}
	return "clear"
}
