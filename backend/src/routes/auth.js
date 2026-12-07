import { Router } from 'express';
import { AuthService } from '../../services/auth-service.js';
import { SessionManager } from '../../session/SessionManager.js';

export const authRouter = Router();

const COOKIE_NAME = 'andesite_session';

// ======= helper functions =======
function readSessionCookie(request) {
  const cookie = request.headers.cookie?.split(';').map((item) => item.trim())
    .find((item) => item.startsWith(`${COOKIE_NAME}=`));
  return cookie?.slice(COOKIE_NAME.length + 1) ?? '';
}

function setSessionCookie(response, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  response.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax${secure}`);
}

function clearSessionCookie(response) {
  response.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
// ==================================

authRouter.post('/signup', async (request, response, next) => {
  try {
    const user = await AuthService.register(request.body ?? {});
    const token = SessionManager.getInstance().createSession(user);
    setSessionCookie(response, token);
    response.status(201).json({ user });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', async (request, response, next) => {
  try {
    const user = await AuthService.login(request.body ?? {});
    const token = SessionManager.getInstance().createSession(user);
    setSessionCookie(response, token);
    response.json({ user });
  } catch (error) {
    next(error);
  }
});

// session checker; returns the user for the current session
export function requireAuth(request, response, next) {
  const user = SessionManager.getInstance().getSession(readSessionCookie(request));
  if (!user) return response.status(401).json({ error: 'Please log in.' });
  request.user = user;
  next();
}

authRouter.get('/me', requireAuth, (request, response) => {
  response.json({ user: request.user });
});

authRouter.post('/logout', (request, response) => {
  SessionManager.getInstance().destroySession(readSessionCookie(request));
  clearSessionCookie(response);
  response.status(204).end();
});
