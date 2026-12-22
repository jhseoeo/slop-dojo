package main

import "fmt"

func commonArgs(dryRun bool) []string {
	args := []string{"deploy", "--env=prod", "--timeout=60s"}
	if dryRun {
		args = append(args, "--dry-run")
	}
	return args
}

func contains(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

func hostCommands(common, hosts, skip []string) [][]string {
	var cmds [][]string
	for _, h := range hosts {
		if contains(skip, h) {
			continue
		}
		cmds = append(cmds, append(common, "--host="+h))
	}
	return cmds
}

func main() {
	hosts := []string{"web-1", "web-2", "web-3"}
	for _, cmd := range hostCommands(commonArgs(false), hosts, []string{"web-2"}) {
		fmt.Println(cmd)
	}
}
