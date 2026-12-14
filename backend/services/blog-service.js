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

  publishPost: (...args) => PostService.publishPost(...args),
  unpublishPost: (...args) => PostService.unpublishPost(...args),
  votePost: (...args) => VoteService.vote(...args),
  listComments: (...args) => PostService.listComments(...args),
  createComment: (...args) => PostService.createComment(...args),
  toggleFollow: (...args) => SocialService.toggleFollow(...args),
  toggleBookmark: (...args) => BookmarkService.toggleBookmark(...args),
  listFollowing: (...args) => SocialService.listFollowing(...args),
  getProfile: (...args) => ProfileService.getProfile(...args),
};
