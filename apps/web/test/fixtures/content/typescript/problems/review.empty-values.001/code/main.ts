export interface Profile {
  nickname: string | undefined;
  bio: string | undefined;
}

export function patchBody(before: Profile, after: Profile): string {
  const changes: Partial<Profile> = {};
  if (after.nickname !== before.nickname) {
    changes.nickname = after.nickname;
  }
  if (after.bio !== before.bio) {
    changes.bio = after.bio;
  }
  return JSON.stringify(changes);
}
