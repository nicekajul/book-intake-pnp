import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { ensureTabsAndHeaders } from '../src/services/sheets.js';
import { getUserByEmail, createUser, updateUser } from '../src/services/users.js';

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--email') out.email = args[++i];
    if (args[i] === '--password') out.password = args[++i];
    if (args[i] === '--name') out.name = args[++i];
  }
  return out;
}

async function main() {
  const { email, password, name } = parseArgs();
  const finalEmail = (email || process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const finalPassword = password || process.env.SEED_ADMIN_PASSWORD || '';
  const finalName = name || process.env.SEED_ADMIN_NAME || 'Admin';

  if (!finalEmail || !finalPassword) {
    console.error(
      'Usage: npm run seed:admin -- --email you@example.com --password "strongpassword" [--name "Full Name"]\n' +
        'Or set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD / SEED_ADMIN_NAME in the environment.'
    );
    process.exit(1);
  }
  if (finalPassword.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  await ensureTabsAndHeaders();

  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  const passwordHash = await bcrypt.hash(finalPassword, rounds);

  const existing = await getUserByEmail(finalEmail);
  if (existing) {
    await updateUser(finalEmail, {
      PasswordHash: passwordHash,
      FullName: finalName,
      Role: 'Admin',
      IsActive: true,
    });
    console.log(`Updated existing user ${finalEmail} to Admin with a new password.`);
  } else {
    await createUser({
      Email: finalEmail,
      PasswordHash: passwordHash,
      FullName: finalName,
      Role: 'Admin',
      IsActive: true,
      CreatedAt: new Date().toISOString(),
    });
    console.log(`Created Admin user ${finalEmail}.`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
