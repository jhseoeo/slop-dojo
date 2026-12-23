interface Item {
  price: number;
}

const item = JSON.parse('{"price":"1200"}') as Item;
console.log(item.price + 300);
