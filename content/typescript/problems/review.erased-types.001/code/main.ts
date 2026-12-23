interface Signup {
  email: string;
  agreed: boolean;
}

export function agreedEmails(body: string): string[] {
  const signups = JSON.parse(body) as Signup[];
  return signups
    .filter((signup) => signup.agreed)
    .map((signup) => signup.email);
}
