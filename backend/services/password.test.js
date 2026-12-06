import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, verifyPassword } from './password.js';
import { AuthService } from './auth-service.js';

test('password hashes verify only the original password', async () => {
  const { salt, hash } = await hashPassword('correct horse battery staple');
  assert.equal(await verifyPassword('correct horse battery staple', salt, hash), true);
  assert.equal(await verifyPassword('incorrect password', salt, hash), false);
});

test('signup rejects malformed email addresses before database access', async () => {
  for (const email of ['', 'not-an-email', 'x@y', 'x@@example.com']) {
    await assert.rejects(
      AuthService.register({ username: 'testuser', email, password: 'long enough password' }),
      (error) => error.status === 400,
    );
  }
});
