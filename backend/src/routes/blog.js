import { Router } from 'express';
import { BlogService } from '../../services/blog-service.js';
import { requireAuth } from './auth.js';

export const blogRouter = Router();
blogRouter.use(requireAuth);

// save or remove a bookmark for the current user
blogRouter.post('/posts/:id/bookmark', async (request, response, next) => {
  try {
    const result = await BlogService.toggleBookmark(request.user.id, request.params.id);
    if (!result) return response.status(404).json({ error: 'Post not found.' });
    response.json(result);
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
