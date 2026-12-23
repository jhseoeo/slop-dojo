interface Poster {
  size: string;
  paper: string;
  copies: number;
}

interface PosterChoice {
  size?: string;
  paper?: string;
  copies?: number;
}

const STANDARD: Poster = { size: "A2", paper: "matte", copies: 1 };

export function posterOrder(choice: PosterChoice): Poster {
  return { ...STANDARD, ...choice };
}
