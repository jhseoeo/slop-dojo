interface Drink {
  name: string;
  price: number;
}

const body = '{"name": "latte", "price": "4500", "cost": 900}';
const drink = JSON.parse(body) as Drink;

console.log(typeof drink.price);
console.log(drink.price + 500);
console.log(JSON.stringify(drink));

interface DrinkMessage {
  name: string;
  price: string;
}

const message = JSON.parse(body) as DrinkMessage;
const menu: Drink = { name: message.name, price: Number(message.price) };

console.log(typeof menu.price);
console.log(menu.price + 500);
console.log(JSON.stringify(menu));
