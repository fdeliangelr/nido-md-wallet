import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '../../../../lib/db';
import { expenses, users } from '../../../../lib/schema';
import { getSession } from '../../../../lib/session';
import { parseExpenseMeta } from '../../../../lib/expense-meta';

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  const { id } = await context.params;
  const expenseId = Number(id);
  if (!Number.isInteger(expenseId) || expenseId <= 0) {
    return NextResponse.json({ error: 'Gasto inválido.' }, { status: 400 });
  }

  try {
    let reason = '';
    try {
      const body = await request.json();
      reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
    } catch (error) {}

    if (!reason) {
      const url = new URL(request.url);
      reason = (url.searchParams.get('reason') ?? '').trim();
    }

    const [user] = await db
      .select({ id: users.id, coupleId: users.coupleId })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }

    const [row] = await db
      .select()
      .from(expenses)
      .where(eq(expenses.id, expenseId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: 'Gasto no encontrado.' }, { status: 404 });
    }

    const canAccess =
      row.userId === user.id ||
      (user.coupleId !== null && row.coupleId === user.coupleId);

    if (!canAccess) {
      return NextResponse.json({ error: 'Gasto no encontrado.' }, { status: 404 });
    }

    if (row.deletedAt) {
      return NextResponse.json({ ok: true });
    }

    const meta = parseExpenseMeta(row.description);
    const isShared = row.category === 'pareja' && meta.type !== 'liquidacion';

    if (isShared && !reason) {
      return NextResponse.json(
        { error: 'El motivo es obligatorio para gastos compartidos.' },
        { status: 400 }
      );
    }

    await db
      .update(expenses)
      .set({ deletedAt: new Date(), deletionReason: reason || null })
      .where(eq(expenses.id, expenseId));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error al eliminar el gasto:', error);
    return NextResponse.json(
      { error: 'No se pudo eliminar el gasto.' },
      { status: 500 }
    );
  }
}
