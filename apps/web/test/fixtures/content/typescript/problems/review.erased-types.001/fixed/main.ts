interface Member {
  id: number;
  name: string;
  joinedOn: string;
  email: string;
  passwordHash: string;
}

interface PublicProfile {
  name: string;
  joinedOn: string;
}

export function profileJson(member: Member): string {
  const profile: PublicProfile = {
    name: member.name,
    joinedOn: member.joinedOn,
  };
  return JSON.stringify(profile);
}
