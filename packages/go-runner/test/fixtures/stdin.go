package main

import (
	"fmt"
	"io"
	"os"
)

func main() {
	n, err := io.ReadAll(os.Stdin)
	fmt.Println(len(n), err)
}
