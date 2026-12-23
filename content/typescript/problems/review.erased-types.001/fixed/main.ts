interface Signup {
  email: string;
  agreed: string;
}

export function agreedEmails(body: string): string[] {
  const signups = JSON.parse(body) as Signup[];
  return signups
    .filter((signup) => signup.agreed === "true")
    .map((signup) => signup.email);
}
