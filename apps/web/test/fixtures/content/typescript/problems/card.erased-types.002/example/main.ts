interface User {
  name: string;
}

const body = '{"name":"Mina","admin":true}';
const user = JSON.parse(body) as User;
const card: User = { name: user.name };
console.log(card);
