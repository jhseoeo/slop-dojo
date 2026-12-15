package main

import "fmt"

func main() {
	nums := []int{1, 2, 3, 4, 5}
	mid := nums[1:3]
	fmt.Println(mid, len(mid), cap(mid))

	mid[0] = 20
	fmt.Println(nums)

	mid = append(mid, 40)
	fmt.Println(nums)

	scores := []int{7, 2, 9, 4}
	high := scores[:0]
	for _, s := range scores {
		if s >= 5 {
			high = append(high, s)
		}
	}
	fmt.Println(high, scores)

	scores = []int{7, 2, 9, 4}
	var kept []int
	for _, s := range scores {
		if s >= 5 {
			kept = append(kept, s)
		}
	}
	fmt.Println(kept, scores)
}
