import { NextResponse } from 'next/server';
import { and, desc, eq, isNull, ne } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { notifications, users } from '../../../lib/schema';
import { getSession } from '../../../lib/session';

export async function GET() {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const rows = await db
      .select({
        id: notifications.id,
        amount: notifications.amount,
        currency: notifications.currency,
        paymentMethod: notifications.paymentMethod,
        paymentAlias: notifications.paymentAlias,
        message: notifications.message,
        createdAt: notifications.createdAt,
        senderName: users.name,
      })
      .from(notifications)
      .innerJoin(users, eq(notifications.senderId, users.id))
      .where(
        and(
          eq(notifications.recipientId, session.userId),
          isNull(notifications.readAt)
        )
      )
      .orderBy(desc(notifications.createdAt))
      .limit(10);

    return NextResponse.json({
      notifications: rows.map((row) => ({
        ...row,
        amount: Number(row.amount),
      })),
    });
  } catch (error) {
    console.error('Error al obtener las notificaciones:', error);
    return NextResponse.json(
      { error: 'No se pudieron obtener las notificaciones.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const amount = Number(body?.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'El monto del aviso debe ser mayor a cero.' },
        { status: 400 }
      );
    }

    const [sender] = await db
      .select({
        id: users.id,
        name: users.name,
        coupleId: users.coupleId,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!sender?.coupleId) {
      return NextResponse.json(
        { error: 'Necesitás una pareja vinculada para enviar avisos.' },
        { status: 400 }
      );
    }

    const [partner] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.coupleId, sender.coupleId), ne(users.id, sender.id)))
      .limit(1);

    if (!partner) {
      return NextResponse.json(
        { error: 'No se encontró a tu pareja.' },
        { status: 400 }
      );
    }

    const paymentMethod = body?.paymentMethod === 'cash' ? 'cash' : 'transfer';
    const paymentAlias =
      typeof body?.paymentAlias === 'string' && body.paymentAlias.trim()
        ? body.paymentAlias.trim().slice(0, 100)
        : null;
    const message =
      typeof body?.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 240)
        : null;

    const [created] = await db
      .insert(notifications)
      .values({
        coupleId: sender.coupleId,
        senderId: sender.id,
        recipientId: partner.id,
        amount: amount.toFixed(6),
        currency: 'USD',
        paymentMethod,
        paymentAlias,
        message,
      })
      .returning();

    return NextResponse.json(
      {
        notification: {
          ...created,
          amount: Number(created.amount),
          senderName: sender.name,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error al enviar la notificación:', error);
    return NextResponse.json(
      { error: 'No se pudo enviar el aviso.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body?.all === true) {
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(notifications.recipientId, session.userId),
            isNull(notifications.readAt)
          )
        );

      return NextResponse.json({ ok: true });
    }

    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: 'Notificación inválida.' },
        { status: 400 }
      );
    }

    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, id),
          eq(notifications.recipientId, session.userId)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error al marcar la notificación:', error);
    return NextResponse.json(
      { error: 'No se pudo marcar el aviso.' },
      { status: 500 }
    );
  }
}
