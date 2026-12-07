import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/session';
import { CoupleError, joinCouple } from '../../../../lib/couple';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json(
      await joinCouple(session.userId, String(body?.code ?? ''))
    );
  } catch (error) {
    if (error instanceof CoupleError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error('Error al vincular la pareja:', error);
    return NextResponse.json(
      { error: 'No se pudo vincular la pareja.' },
      { status: 500 }
    );
  }
}
