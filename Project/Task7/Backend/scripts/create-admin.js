require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');
const { email, validPassword, requireText } = require('../src/validation');

async function main() {
  const name = requireText(process.env.ADMIN_NAME, 'ADMIN_NAME', 100, 2);
  const normalizedEmail = email(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!normalizedEmail) throw new Error('Set a valid ADMIN_EMAIL in .env.');
  if (!validPassword(password)) throw new Error('ADMIN_PASSWORD must be at least 8 characters, no more than 72 UTF-8 bytes, and include uppercase, lowercase and a number.');
  const passwordHash = await bcrypt.hash(password, 12);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    let [roles] = await connection.execute("SELECT role_id FROM roles WHERE role_name = 'Admin'");
    let roleId;
    if (roles.length) {
      roleId = roles[0].role_id;
      await connection.execute(
        "UPDATE roles SET description = ? WHERE role_id = ?",
        ['PeakFit back-office administrator', roleId]
      );
    } else {
      const [roleInsert] = await connection.execute(
        "INSERT INTO roles (role_name, description) VALUES ('Admin', ?)",
        ['PeakFit back-office administrator']
      );
      roleId = roleInsert.insertId;
    }

    const [admins] = await connection.execute('SELECT admin_id FROM admins WHERE email = ?', [normalizedEmail]);
    if (admins.length) {
      await connection.execute(
        `UPDATE admins SET role_id = ?, full_name = ?, password_hash = ?, is_active = 1,
         auth_version = auth_version + 1 WHERE admin_id = ?`,
        [roleId, name, passwordHash, admins[0].admin_id]
      );
    } else {
      await connection.execute(
        `INSERT INTO admins (role_id, full_name, email, password_hash, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        [roleId, name, normalizedEmail, passwordHash]
      );
    }

    await connection.commit();
    console.log(`Admin account ready: ${normalizedEmail}`);
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

main().catch(async (error) => {
  console.error('Could not create admin account:', error.message);
  await pool.end();
  process.exitCode = 1;
});
