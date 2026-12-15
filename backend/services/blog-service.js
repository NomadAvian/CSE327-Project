// Facade for blog routes. It coordinates specialized services and returns
// complete route-level results where a request needs more than one service.
import { BookmarkService } from './bookmark-service.js';
import { PostService } from './post-service.js';
import { ProfileService } from './profile-service.js';
import { SocialService } from './social-service.js';
import { VoteService } from '../votes/vote-service.js';

export const BlogService = {
  async listPosts(userId) {
    const posts = await PostService.listPosts(userId);
    return VoteService.addVotes(posts, userId);
  },

  async readPost(postId, userId) {
    const post = await PostService.readPost(postId);
    if (!post) return null;
    const [postWithVotes] = await VoteService.addVotes([post], userId);
    return postWithVotes;
  },

  publishPost: (authorId, vaultId, noteId, payload) =>
    PostService.publishPost(authorId, vaultId, noteId, payload),
  unpublishPost: (authorId, vaultId, noteId) =>
    PostService.unpublishPost(authorId, vaultId, noteId),
  votePost: (postId, userId, type) => VoteService.vote(postId, userId, type),
  listComments: (postId) => PostService.listComments(postId),
  createComment: (postId, authorId, body) => PostService.createComment(postId, authorId, body),
  toggleFollow: (targetUserId, followerId) => SocialService.toggleFollow(targetUserId, followerId),
  toggleBookmark: (userId, postId, vaultId) => BookmarkService.toggleBookmark(userId, postId, vaultId),
  listFollowing: (userId) => SocialService.listFollowing(userId),
  getProfile: (userId, viewerId) => ProfileService.getProfile(userId, viewerId),
};
