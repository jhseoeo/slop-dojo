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
  return {
    size: choice.size ?? STANDARD.size,
    paper: choice.paper ?? STANDARD.paper,
    copies: choice.copies ?? STANDARD.copies,
  };
}
