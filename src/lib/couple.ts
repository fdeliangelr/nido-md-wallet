import { and, eq, ne } from 'drizzle-orm';
import { db } from './db';
import { couples, users } from './schema';

export class CoupleError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'CoupleError';
    this.status = status;
  }
}

export interface CoupleState {
  paired: boolean;
  inviteCode: string | null;
  coupleId: number | null;
  partner: { id: number; name: string; email: string } | null;
  coupleName: string | null;
  splitMode: string;
  user1Ratio: number;
  user2Ratio: number;
  myRatio: number;
  partnerRatio: number;
  ratioUserId: number | null;
  myAlias: string | null;
  partnerAlias: string | null;
}

export const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'NIDO-';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

export const getCoupleState = async (userId: number): Promise<CoupleState> => {
  const [user] = await db
    .select({
      id: users.id,
      coupleId: users.coupleId,
      paymentAlias: users.paymentAlias,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user?.coupleId) {
    return {
      paired: false,
      inviteCode: null,
      coupleId: null,
      partner: null,
      coupleName: null,
      splitMode: '50_50',
      user1Ratio: 50,
      user2Ratio: 50,
      myRatio: 50,
      partnerRatio: 50,
      ratioUserId: null,
      myAlias: user?.paymentAlias ?? null,
      partnerAlias: null,
    };
  }

  const [couple] = await db
    .select()
    .from(couples)
    .where(eq(couples.id, user.coupleId))
    .limit(1);

  const partnerRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      paymentAlias: users.paymentAlias,
    })
    .from(users)
    .where(and(eq(users.coupleId, user.coupleId), ne(users.id, userId)))
    .limit(1);

  const splitMode = couple?.splitMode ?? '50_50';
  const storedUser1Ratio = couple?.user1Ratio ?? 50;
  const storedUser2Ratio = couple?.user2Ratio ?? 50;
  const ratioUserId = couple?.ratioUserId ?? null;
  const isRatioOwner = ratioUserId === null || ratioUserId === userId;
  const myRatio =
    splitMode === 'proportional'
      ? isRatioOwner
        ? storedUser1Ratio
        : storedUser2Ratio
      : 50;
  const partnerRatio = 100 - myRatio;

  return {
    paired: partnerRows.length > 0,
    inviteCode: couple?.inviteCode ?? null,
    coupleId: user.coupleId,
    partner: partnerRows[0] ?? null,
    coupleName: couple?.name ?? null,
    splitMode,
    user1Ratio: myRatio,
    user2Ratio: partnerRatio,
    myRatio,
    partnerRatio,
    ratioUserId,
    myAlias: user.paymentAlias ?? null,
    partnerAlias: partnerRows[0]?.paymentAlias ?? null,
  };
};

export const createInvite = async (userId: number): Promise<CoupleState> => {
  const current = await getCoupleState(userId);
  if (current.inviteCode) {
    return current;
  }

  let created: { id: number; inviteCode: string } | undefined;

  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    try {
      const [couple] = await db
        .insert(couples)
        .values({ inviteCode: generateInviteCode() })
        .returning({ id: couples.id, inviteCode: couples.inviteCode });
      created = couple;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }

  if (!created) {
    throw new CoupleError('No se pudo crear el código de invitación.', 500);
  }

  await db
    .update(users)
    .set({ coupleId: created.id })
    .where(eq(users.id, userId));

  return {
    paired: false,
    inviteCode: created.inviteCode,
    coupleId: created.id,
    partner: null,
    coupleName: 'Nuestro Nido',
    splitMode: '50_50',
    user1Ratio: 50,
    user2Ratio: 50,
    myRatio: 50,
    partnerRatio: 50,
    ratioUserId: null,
    myAlias: current.myAlias,
    partnerAlias: null,
  };
};

export const joinCouple = async (
  userId: number,
  rawCode: string
): Promise<CoupleState> => {
  const code = String(rawCode ?? '').trim().toUpperCase();
  if (!code) {
    throw new CoupleError('Ingresá un código válido.', 400);
  }

  const [couple] = await db
    .select()
    .from(couples)
    .where(eq(couples.inviteCode, code))
    .limit(1);

  if (!couple) {
    throw new CoupleError('El código no existe o ya expiró.', 404);
  }

  const [currentUser] = await db
    .select({ coupleId: users.coupleId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (currentUser?.coupleId === couple.id) {
    return getCoupleState(userId);
  }

  const members = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.coupleId, couple.id))
    .limit(2);

  if (members.length >= 2) {
    throw new CoupleError('Esta pareja ya tiene dos integrantes.', 409);
  }

  await db
    .update(users)
    .set({ coupleId: couple.id })
    .where(eq(users.id, userId));

  return getCoupleState(userId);
};

export const leaveCouple = async (userId: number): Promise<CoupleState> => {
  await db.update(users).set({ coupleId: null }).where(eq(users.id, userId));

  return {
    paired: false,
    inviteCode: null,
    coupleId: null,
    partner: null,
    coupleName: null,
    splitMode: '50_50',
    user1Ratio: 50,
    user2Ratio: 50,
    myRatio: 50,
    partnerRatio: 50,
    ratioUserId: null,
    myAlias: null,
    partnerAlias: null,
  };
};

export const updateAlias = async (
  userId: number,
  rawAlias: unknown
): Promise<{ alias: string | null }> => {
  const alias =
    typeof rawAlias === 'string' && rawAlias.trim().length > 0
      ? rawAlias.trim().slice(0, 100)
      : null;

  await db.update(users).set({ paymentAlias: alias }).where(eq(users.id, userId));

  return { alias };
};

export const updateSplit = async (
  userId: number,
  splitModeRaw: unknown,
  user1RatioRaw: unknown
): Promise<Pick<CoupleState, 'splitMode' | 'user1Ratio' | 'user2Ratio'>> => {
  const [currentUser] = await db
    .select({ coupleId: users.coupleId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!currentUser?.coupleId) {
    throw new CoupleError(
      'Todavía no tenés una pareja vinculada.',
      400
    );
  }

  const splitMode = splitModeRaw === 'proportional' ? 'proportional' : '50_50';
  const rawRatio = Number(user1RatioRaw);
  const user1Ratio =
    splitMode === 'proportional' && Number.isFinite(rawRatio)
      ? Math.min(100, Math.max(0, Math.round(rawRatio)))
      : 50;
  const user2Ratio = 100 - user1Ratio;

  await db
    .update(couples)
    .set({ splitMode, user1Ratio, user2Ratio, ratioUserId: userId })
    .where(eq(couples.id, currentUser.coupleId));

  return { splitMode, user1Ratio, user2Ratio };
};
