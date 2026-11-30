package main

import "fmt"

// Merge는 a와 b를 합친 새 맵을 돌려준다. 키가 겹치면 b의 값을 쓴다.
func Merge(a, b map[string]int) map[string]int {
	out := make(map[string]int, len(a)+len(b))
	for k, v := range a {
		out[k] = v
	}
	for k, v := range b {
		out[k] = v
	}
	return out
}

func main() {
	fmt.Println(Merge(map[string]int{"x": 1}, map[string]int{"y": 2}))
}
