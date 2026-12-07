import { hash } from 'bcryptjs';
import { neon } from '@neondatabase/serverless';

const COUPLE = {
  name: 'Nuestro Nido',
  inviteCode: 'NIDO-PAREJA',
  splitMode: '50_50',
  user1Ratio: 50,
  user2Ratio: 50,
};

const TEST_USERS = [
  {
    name: 'Ana Demo',
    email: 'ana@nidomdwallet.com',
    password: 'Nido1234!',
  },
  {
    name: 'Leo Demo',
    email: 'leo@nidomdwallet.com',
    password: 'Nido1234!',
  },
];

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL no está configurada. Revisa tu archivo .env.local.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const [couple] = await sql`
  INSERT INTO couples (name, invite_code, split_mode, user1_ratio, user2_ratio)
  VALUES (${COUPLE.name}, ${COUPLE.inviteCode}, ${COUPLE.splitMode}, ${COUPLE.user1Ratio}, ${COUPLE.user2Ratio})
  ON CONFLICT (invite_code) DO UPDATE
  SET name = EXCLUDED.name,
      split_mode = EXCLUDED.split_mode,
      user1_ratio = EXCLUDED.user1_ratio,
      user2_ratio = EXCLUDED.user2_ratio
  RETURNING id
`;

for (const user of TEST_USERS) {
  const passwordHash = await hash(user.password, 10);
  await sql`
    INSERT INTO users (name, email, password_hash, couple_id)
    VALUES (${user.name}, ${user.email}, ${passwordHash}, ${couple.id})
    ON CONFLICT (email) DO UPDATE
    SET name = EXCLUDED.name,
        password_hash = EXCLUDED.password_hash,
        couple_id = EXCLUDED.couple_id
  `;
}

console.log('Usuarios de prueba listos y vinculados a la pareja:');
console.log(`  Pareja: ${COUPLE.name} (código de invitación: ${COUPLE.inviteCode})`);
for (const user of TEST_USERS) {
  console.log(`  Correo: ${user.email}  |  Contraseña: ${user.password}`);
}
