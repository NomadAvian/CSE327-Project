import { Router } from 'express';
import { BlogService } from '../../services/blog-service.js';
import { requireAuth } from './auth.js';

export const blogRouter = Router();
blogRouter.use(requireAuth);

// publish a note owned by the current user
blogRouter.post('/posts/publish', async (request, response, next) => {
  try {
    const post = await BlogService.publishPost(
      request.user.id,
      request.body?.vaultId,
      request.body?.noteId,
      request.body ?? {},
    );
    if (!post) return response.status(404).json({ error: 'Note not found.' });
    response.status(200).json({ post });
  } catch (error) {
    next(error);
  }
});

// remove a note-backed post from the public feed without deleting it
blogRouter.post('/posts/unpublish', async (request, response, next) => {
  try {
    const post = await BlogService.unpublishPost(
      request.user.id,
      request.body?.vaultId,
      request.body?.noteId,
    );
    if (!post) return response.status(404).json({ error: 'Published post not found.' });
    response.json({ post });
  } catch (error) {
    next(error);
  }
});

// save or remove a bookmark for the current user
// full post view
blogRouter.get('/posts/:id', async (request, response, next) => {
  try {
    const post = await BlogService.readPost(request.params.id, request.user.id);
    if (!post) return response.status(404).json({ error: 'Post not found.' });
    response.json({ post });
  } catch (error) {
    next(error);
  }
});

blogRouter.get('/posts/:id/comments', async (request, response, next) => {
  try {
    const comments = await BlogService.listComments(request.params.id);
    if (comments === null) return response.status(404).json({ error: 'Post not found.' });
    response.json({ comments });
  } catch (error) {
    next(error);
  }
});

blogRouter.post('/posts/:id/comments', async (request, response, next) => {
  try {
    const comment = await BlogService.createComment(
      request.params.id,
      request.user.id,
      request.body?.body,
    );
    if (!comment) return response.status(404).json({ error: 'Post not found.' });
    response.status(201).json({ comment });
  } catch (error) {
    next(error);
  }
});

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

// upvote or downvote a published note
blogRouter.post('/posts/:id/vote', async (request, response, next) => {
  try {
    const result = await BlogService.votePost(request.params.id, request.user.id, request.body?.type);
    if (!result) return response.status(404).json({ error: 'Post not found.' });
    response.json(result);
  } catch (error) {
    next(error);
  }
});
