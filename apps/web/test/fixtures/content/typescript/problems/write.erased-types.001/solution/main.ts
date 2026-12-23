export interface Member {
  name: string;
  email: string;
}

export interface Badge {
  name: string;
}

export function badge(member: Member): Badge {
  return { name: member.name };
}

console.log(badge({ name: "Mina", email: "mina@example.com" }));
