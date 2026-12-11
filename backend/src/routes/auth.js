import { Router } from 'express';
import { AuthService } from '../../services/auth-service.js';
import { SESSION_TTL_MS, SessionManager } from '../../session/SessionManager.js';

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
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  response.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
  );
}

function clearSessionCookie(response) {
  response.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

// an older token in this browser is destroyed before a new one is issued
function startSession(request, response, user) {
  const sessions = SessionManager.getInstance();
  sessions.destroySession(readSessionCookie(request));
  setSessionCookie(response, sessions.createSession(user));
}
// ==================================

authRouter.post('/signup', async (request, response, next) => {
  try {
    const user = await AuthService.register(request.body ?? {});
    startSession(request, response, user);
    response.status(201).json({ user });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', async (request, response, next) => {
  try {
    const user = await AuthService.login(request.body ?? {});
    startSession(request, response, user);
    response.json({ user });
  } catch (error) {
    next(error);
  }
});

// session checker; loads the current user for this request
export async function requireAuth(request, response, next) {
  try {
    const sessions = SessionManager.getInstance();
    const token = readSessionCookie(request);
    const session = sessions.getSession(token);
    if (!session) return response.status(401).json({ error: 'Please log in.' });

    const user = await AuthService.findById(session.userId);
    if (!user) {
      sessions.destroySession(token);
      return response.status(401).json({ error: 'Please log in.' });
    }

    request.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

authRouter.get('/me', requireAuth, (request, response) => {
  response.json({ user: request.user });
});

authRouter.post('/logout', (request, response) => {
  SessionManager.getInstance().destroySession(readSessionCookie(request));
  clearSessionCookie(response);
  response.status(204).end();
});
