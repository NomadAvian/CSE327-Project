import { getPool } from '../src/config/db.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// helper: normalize + validate username, email, pass
function validateAccount(username, email, password) {
  if (typeof username !== 'string' || !username.trim() || username.trim().length > 80) {
    throw new AuthError('name must be between 1 and 80 characters');
  }
  if (typeof email !== 'string' || email.length > 254 || !EMAIL_REGEX.test(email.trim())) {
    throw new AuthError('enter a valid email address');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 1024) {
    throw new AuthError('password must be at least 8 characters');
  }
  return { username: username.trim(), email: email.trim().toLowerCase() };
}

export const AuthService = {
  async register({ username, email, password } = {}) {
    const account = validateAccount(username, email, password);
    const { salt, hash } = await hashPassword(password);
    try {
      const [result] = await getPool().execute(
        'INSERT INTO users (username, email, password_salt, password_hash) VALUES (?, ?, ?, ?)',
        [account.username, account.email, salt, hash],
      );
      return { id: result.insertId, ...account, role: 'user' };
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw new AuthError('an account with that name or email already exists', 409);
      }
      throw error;
    }
  },

  // for session checks, the session only stores the id
  async findById(id) {
    const userId = Number(id);
    if (!Number.isInteger(userId) || userId <= 0) return null;

    const [rows] = await getPool().execute(
      'SELECT id, username, email, role FROM users WHERE id = ? LIMIT 1',
      [userId],
    );
    return rows[0] ?? null;
  },

  async login({ email, password } = {}) {
    if (typeof email !== 'string' || !email.trim() || email.length > 254
      || typeof password !== 'string' || password.length > 1024) {
      throw new AuthError('invalid email or password', 401);
    }
    const [rows] = await getPool().execute(
      'SELECT id, username, email, role, password_salt, password_hash FROM users WHERE email = ? LIMIT 1',
      [email.trim().toLowerCase()],
    );
    const user = rows[0];
    if (!user || !await verifyPassword(password, user.password_salt, user.password_hash)) {
      throw new AuthError('invalid email or password', 401);
    }
    return { id: user.id, username: user.username, email: user.email, role: user.role };
  },
};
