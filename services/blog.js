// blog, feed, comment, follow, bookmark, api
//
// Mount it with:  app.use('/api/blog', blogRouter);
//
// Public (no login needed; if the visitor IS logged in they also get their votes/bookmarks/follow state):
//   GET  /posts                 ?q= &tag= &author= &limit= &offset=
//   GET  /posts/:id
//   GET  /posts/:id/comments
//   GET  /authors/:id
// Login required:
//   GET  /feed                  posts from authors I follow
//   GET  /mine                  my posts, drafts included
//   POST /posts                 create a draft
//   PATCH /posts/:id            edit (optional notifyFollowers: true)
//   DELETE /posts/:id           author or moderator
//   POST /posts/:id/publish     draft -> published, notifies followers (Observer pattern)
//   PUT  /posts/:id/vote        { direction: 'up' | 'down' | 'none' }
//   POST /posts/:id/comments    { body }
//   DELETE /comments/:id        author or moderator
//   POST /posts/:id/bookmark    toggle
//   GET  /bookmarks
//   POST /authors/:id/follow    toggle (follow / unfollow)
//   PUT  /profile               { bio, theme, fontFamily }
//   GET  /notifications         { unread, notifications }
//   GET  /notifications/stream  live updates (Server-Sent Events)
//   POST /notifications/read-all
//   POST /notifications/:id/read

import { Router } from 'express';
import { BlogService } from '../../services/blog-service.js';
import { NotificationService } from '../../services/notification-service.js';
import { LiveConnections } from '../../services/observers/LiveConnections.js';
import { requireAuth, optionalAuth } from '../../auth/require-auth.js'; // adjust the path to where the login middleware lives

export const blogRouter = Router();

// Runs a handler and turns thrown errors into JSON responses.
// Services throw errors with a `status` (400, 404, ...) for problems the user can fix.
const route = (handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
};

const notFound = (res, what) => res.status(404).json({ error: `${what} not found.` });
const viewerId = (req) => req.user?.id ?? null;

// ------------------------------------------------------------------ public reading
blogRouter.get('/posts', optionalAuth, route(async (req, res) => {
  const { q, tag, author, limit, offset } = req.query;
  res.json(await BlogService.listPosts(
    { search: q, tag, authorId: author, limit, offset },
    viewerId(req),
  ));
}));

blogRouter.get('/posts/:id', optionalAuth, route(async (req, res) => {
  const post = await BlogService.readPost(req.params.id, viewerId(req));
  if (!post) return notFound(res, 'Post');
  res.json(post);
}));

blogRouter.get('/posts/:id/comments', optionalAuth, route(async (req, res) => {
  res.json(await BlogService.listComments(req.params.id, viewerId(req)));
}));

blogRouter.get('/authors/:id', optionalAuth, route(async (req, res) => {
  const profile = await BlogService.getProfile(req.params.id, viewerId(req));
  if (!profile) return notFound(res, 'Author');
  res.json(profile);
}));

// ------------------------------------------------------------------ my posts, feed, bookmarks
blogRouter.get('/feed', requireAuth, route(async (req, res) => {
  const { limit, offset } = req.query;
  res.json(await BlogService.listPosts({ followedBy: req.user.id, limit, offset }, req.user.id));
}));

blogRouter.get('/mine', requireAuth, route(async (req, res) => {
  res.json(await BlogService.listMyPosts(req.user.id));
}));

blogRouter.get('/bookmarks', requireAuth, route(async (req, res) => {
  res.json(await BlogService.listBookmarks(req.user.id));
}));

// ------------------------------------------------------------------ writing posts
blogRouter.post('/posts', requireAuth, route(async (req, res) => {
  res.status(201).json(await BlogService.createPost(req.user.id, req.body));
}));

blogRouter.patch('/posts/:id', requireAuth, route(async (req, res) => {
  const post = await BlogService.updatePost(req.params.id, req.user.id, req.body);
  if (!post) return notFound(res, 'Post');
  res.json(post);
}));

blogRouter.delete('/posts/:id', requireAuth, route(async (req, res) => {
  const deleted = await BlogService.deletePost(req.params.id, req.user);
  if (!deleted) return notFound(res, 'Post');
  res.sendStatus(204);
}));

// The moment that notifies the author's followers.
blogRouter.post('/posts/:id/publish', requireAuth, route(async (req, res) => {
  const post = await BlogService.publishPost(req.params.id, req.user.id);
  if (!post) return notFound(res, 'Post');
  res.json(post);
}));

// ------------------------------------------------------------------ votes, comments, bookmarks, follows
blogRouter.put('/posts/:id/vote', requireAuth, route(async (req, res) => {
  res.json(await BlogService.votePost(req.params.id, req.user.id, req.body?.direction));
}));

blogRouter.post('/posts/:id/comments', requireAuth, route(async (req, res) => {
  res.status(201).json(await BlogService.createComment(req.params.id, req.user.id, req.body?.body));
}));

blogRouter.delete('/comments/:id', requireAuth, route(async (req, res) => {
  const deleted = await BlogService.deleteComment(req.params.id, req.user);
  if (!deleted) return notFound(res, 'Comment');
  res.sendStatus(204);
}));

blogRouter.post('/posts/:id/bookmark', requireAuth, route(async (req, res) => {
  res.json(await BlogService.toggleBookmark(req.params.id, req.user.id));
}));

blogRouter.post('/authors/:id/follow', requireAuth, route(async (req, res) => {
  res.json(await BlogService.toggleFollow(req.params.id, req.user.id));
}));

blogRouter.put('/profile', requireAuth, route(async (req, res) => {
  res.json(await BlogService.updateProfile(req.user.id, req.body));
}));

// ------------------------------------------------------------------ notifications
blogRouter.get('/notifications', requireAuth, route(async (req, res) => {
  res.json(await NotificationService.list(req.user.id, req.query.limit));
}));

// Live updates. The browser keeps this connection open (EventSource) and the
// server writes to it whenever FollowerObserver has a new notification for this user.
blogRouter.get('/notifications/stream', requireAuth, (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // stop nginx from holding the messages back
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');

  LiveConnections.add(req.user.id, res);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000); // keeps proxies from closing it
  req.on('close', () => {
    clearInterval(heartbeat);
    LiveConnections.remove(req.user.id, res);
  });
});

blogRouter.post('/notifications/read-all', requireAuth, route(async (req, res) => {
  await NotificationService.markAllRead(req.user.id);
  res.sendStatus(204);
}));

blogRouter.post('/notifications/:id/read', requireAuth, route(async (req, res) => {
  const updated = await NotificationService.markRead(req.params.id, req.user.id);
  if (!updated) return notFound(res, 'Notification');
  res.sendStatus(204);
}));

export default blogRouter;
