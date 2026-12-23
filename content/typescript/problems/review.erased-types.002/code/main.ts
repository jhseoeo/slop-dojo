interface Applicant {
  name: string;
  role: string;
  portfolio: string;
  expectedPay: number;
}

interface ApplicantCard {
  name: string;
  role: string;
  portfolio: string;
}

export function interviewJson(applicants: Applicant[], role: string): string {
  const cards: ApplicantCard[] = applicants.filter(
    (applicant) => applicant.role === role,
  );
  return JSON.stringify(cards);
}
