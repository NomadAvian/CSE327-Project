import { Router } from 'express';
import { BlogService } from '../../services/blog-service.js';
import { requireAuth } from './auth.js';

export const blogRouter = Router();
blogRouter.use(requireAuth);

// save or remove a bookmark for the current user
blogRouter.post('/posts/:id/bookmark', async (request, response, next) => {
  try {
    const result = await BlogService.toggleBookmark(
      request.user.id,
      request.params.id,
      request.body?.vaultId ?? null,
    );
    if (!result) return response.status(404).json({ error: 'Post not found.' });
    response.json(result);
  } catch (error) {
    next(error);
  }
});

// follow or unfollow an author
blogRouter.post('/authors/:id/follow', async (request, response, next) => {
  try {
    const result = await BlogService.toggleFollow(request.params.id, request.user.id);
    response.json(result);
  } catch (error) {
    next(error);
  }
});

// people the current user follows
blogRouter.get('/following', async (request, response, next) => {
  try {
    const following = await BlogService.listFollowing(request.user.id);
    response.json({ following });
  } catch (error) {
    next(error);
  }
});

// profile of the current user
blogRouter.get('/profile/me', async (request, response, next) => {
  try {
    const profile = await BlogService.getProfile(request.user.id, request.user.id);
    if (!profile) return response.status(404).json({ error: 'Profile not found.' });
    response.json({ profile });
  } catch (error) {
    next(error);
  }
});

// public profile of one user
blogRouter.get('/profile/:id', async (request, response, next) => {
  try {
    const profile = await BlogService.getProfile(request.params.id, request.user.id);
    if (!profile) return response.status(404).json({ error: 'Profile not found.' });
    response.json({ profile });
  } catch (error) {
    next(error);
  }
});

// list posts of an user (newest first)
blogRouter.get('/posts', async (request, response, next) => {
  try {
    const posts = await BlogService.listPosts(request.user.id);
    response.json({ posts });
  } catch (error) {
    next(error);
  }
});
