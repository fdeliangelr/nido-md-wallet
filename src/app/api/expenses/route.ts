import { NextResponse } from 'next/server';
import { and, desc, eq, isNull, ne, or } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { expenses, users } from '../../../lib/schema';
import { getSession } from '../../../lib/session';
import { mapExpense } from '../../../lib/expense-meta';

const normalizeType = (value: unknown) => {
  if (value === 'personal' || value === 'mascota' || value === 'liquidacion') {
    return value;
  }
  return 'pareja';
};

export async function GET() {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const [user] = await db
      .select({ id: users.id, coupleId: users.coupleId })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }

    const visibility = user.coupleId
      ? or(eq(expenses.userId, user.id), eq(expenses.coupleId, user.coupleId))
      : eq(expenses.userId, user.id);

    const rows = await db
      .select()
      .from(expenses)
      .where(and(isNull(expenses.deletedAt), visibility))
      .orderBy(desc(expenses.createdAt));

    return NextResponse.json({ expenses: rows.map(mapExpense) });
  } catch (error) {
    console.error('Error al obtener los gastos:', error);
    return NextResponse.json(
      { error: 'No se pudieron obtener los gastos.' },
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
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const amount = Number(body?.amount);

    if (!title) {
      return NextResponse.json(
        { error: 'La descripción es obligatoria.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'El monto debe ser mayor a cero.' },
        { status: 400 }
      );
    }

    const type = normalizeType(body?.type);

    if (type === 'liquidacion' && body?.confirmSettlement !== true) {
      return NextResponse.json(
        { error: 'La liquidación requiere confirmación explícita.' },
        { status: 400 }
      );
    }

    const [user] = await db
      .select({ id: users.id, coupleId: users.coupleId })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }

    let partnerId: number | null = null;
    if (type !== 'personal' && user.coupleId) {
      const [partner] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.coupleId, user.coupleId), ne(users.id, user.id)))
        .limit(1);
      partnerId = partner?.id ?? null;
    }

    const payerRole =
      body?.payerRole === 'partner'
        ? 'partner'
        : body?.payerRole === 'both'
          ? 'both'
          : 'me';
    const paidBoth = payerRole === 'both';
    const payerUserId = paidBoth
      ? null
      : payerRole === 'partner'
        ? partnerId
        : user.id;

    const meta = {
      title,
      category:
        typeof body?.category === 'string' && body.category
          ? body.category
          : type === 'mascota'
            ? 'mascota'
            : 'otros',
      type,
      petName:
        typeof body?.petName === 'string' && body.petName.trim()
          ? body.petName.trim()
          : undefined,
      splitRatio:
        typeof body?.splitRatio === 'string' && body.splitRatio
          ? body.splitRatio
          : undefined,
      payerMode:
        body?.payerMode === 'both'
          ? 'both'
          : body?.payerMode === 'single'
            ? 'single'
            : undefined,
      payerUserId,
      paidBoth,
      paymentMethod:
        body?.paymentMethod === 'cash'
          ? 'cash'
          : body?.paymentMethod === 'transfer'
            ? 'transfer'
            : undefined,
      paymentAlias:
        typeof body?.paymentAlias === 'string' && body.paymentAlias.trim()
          ? body.paymentAlias.trim().slice(0, 100)
          : undefined,
    };

    const category =
      type === 'personal'
        ? 'personal'
        : type === 'mascota'
          ? 'mascotas'
          : 'pareja';

    const currency =
      typeof body?.currency === 'string' && body.currency
        ? body.currency
        : 'USD';

    const [created] = await db
      .insert(expenses)
      .values({
        userId: user.id,
        coupleId: type === 'personal' ? null : user.coupleId,
        category,
        description: JSON.stringify(meta),
        amount: amount.toFixed(6),
        currency,
      })
      .returning();

    return NextResponse.json({ expense: mapExpense(created) }, { status: 201 });
  } catch (error) {
    console.error('Error al guardar el gasto:', error);
    return NextResponse.json(
      { error: 'No se pudo guardar el gasto.' },
      { status: 500 }
    );
  }
}
