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
  const cards: ApplicantCard[] = applicants
    .filter((applicant) => applicant.role === role)
    .map((applicant) => ({
      name: applicant.name,
      role: applicant.role,
      portfolio: applicant.portfolio,
    }));
  return JSON.stringify(cards);
}
