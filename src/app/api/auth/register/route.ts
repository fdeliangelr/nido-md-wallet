import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '../../../../lib/db';
import { users } from '../../../../lib/schema';
import { hashPassword } from '../../../../lib/password';
import { createSessionCookie } from '../../../../lib/session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body?.name ?? '').trim();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Completa tu nombre, correo y contraseña.' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Ingresa un correo electrónico válido.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 8 caracteres.' },
        { status: 400 }
      );
    }

    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser) {
      return NextResponse.json(
        { error: 'Ya existe una cuenta con ese correo electrónico.' },
        { status: 409 }
      );
    }

    const [createdUser] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash: await hashPassword(password),
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
      });

    await createSessionCookie({
      userId: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
    });

    return NextResponse.json({ user: createdUser }, { status: 201 });
  } catch (error) {
    console.error('Error al registrar usuario:', error);
    return NextResponse.json(
      { error: 'No se pudo crear la cuenta. Intenta nuevamente.' },
      { status: 500 }
    );
  }
}
