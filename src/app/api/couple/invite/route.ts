import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/session';
import { CoupleError, createInvite } from '../../../../lib/couple';

export async function POST() {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    return NextResponse.json(await createInvite(session.userId));
  } catch (error) {
    if (error instanceof CoupleError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error('Error al generar la invitación:', error);
    return NextResponse.json(
      { error: 'No se pudo generar el código de invitación.' },
      { status: 500 }
    );
  }
}
