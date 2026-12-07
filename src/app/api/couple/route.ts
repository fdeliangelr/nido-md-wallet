import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/session';
import {
  CoupleError,
  createInvite,
  getCoupleState,
  joinCouple,
  leaveCouple,
  updateAlias,
  updateSplit,
} from '../../../lib/couple';

const getSessionUserId = async () => {
  const session = await getSession();
  return session?.userId ?? null;
};

const handleCoupleError = (error: unknown) => {
  if (error instanceof CoupleError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  console.error('Error al actualizar la pareja:', error);
  return NextResponse.json(
    { error: 'No se pudo actualizar la pareja.' },
    { status: 500 }
  );
};

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    return NextResponse.json(await getCoupleState(userId));
  } catch (error) {
    console.error('Error al obtener la pareja:', error);
    return NextResponse.json(
      { error: 'No se pudo obtener la pareja.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = String(body?.action ?? '');

    if (action === 'create' || action === 'invite') {
      return NextResponse.json(await createInvite(userId));
    }

    if (action === 'join') {
      return NextResponse.json(await joinCouple(userId, String(body?.code ?? '')));
    }

    if (action === 'leave') {
      return NextResponse.json(await leaveCouple(userId));
    }

    if (action === 'split') {
      return NextResponse.json(
        await updateSplit(userId, body?.splitMode, body?.user1Ratio)
      );
    }

    if (action === 'alias') {
      return NextResponse.json(await updateAlias(userId, body?.alias));
    }

    return NextResponse.json({ error: 'Acción inválida.' }, { status: 400 });
  } catch (error) {
    return handleCoupleError(error);
  }
}
