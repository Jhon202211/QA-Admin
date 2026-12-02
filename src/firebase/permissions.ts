import { auth } from './config';

export type AppRole = 'admin' | 'user';

export async function getCurrentUserRole(): Promise<AppRole> {
  const user = auth.currentUser;
  if (!user) return 'user';
  try {
    const token = await user.getIdTokenResult();
    return token.claims.admin === true ? 'admin' : 'user';
  } catch {
    return 'user';
  }
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  return (await getCurrentUserRole()) === 'admin';
}