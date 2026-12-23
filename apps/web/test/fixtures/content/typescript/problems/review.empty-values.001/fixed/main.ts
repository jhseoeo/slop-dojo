export interface Profile {
  nickname: string | undefined;
  bio: string | undefined;
}

export function patchBody(before: Profile, after: Profile): string {
  const changes: Partial<Record<keyof Profile, string | null>> = {};
  if (after.nickname !== before.nickname) {
    changes.nickname = after.nickname ?? null;
  }
  if (after.bio !== before.bio) {
    changes.bio = after.bio ?? null;
  }
  return JSON.stringify(changes);
}
