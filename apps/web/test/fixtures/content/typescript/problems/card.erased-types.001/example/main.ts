interface User {
  name: string;
}

const body = '{"name":"Mina","admin":true}';
const user = JSON.parse(body) as User;
console.log(Object.keys(user));
