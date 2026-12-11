// Facade pattern
// Blog service abstracts Post, Social, Profile and Bookmark services
import { BookmarkService } from './bookmark-service.js';
import { PostService } from './post-service.js';
import { ProfileService } from './profile-service.js';
import { SocialService } from './social-service.js';

export const BlogService = {
  listPosts: (...args) => PostService.listPosts(...args),
  readPost: (...args) => PostService.readPost(...args),
  createPost: (...args) => PostService.createPost(...args),
  updatePost: (...args) => PostService.updatePost(...args),
  deletePost: (...args) => PostService.deletePost(...args),
  publishPost: (...args) => PostService.publishPost(...args),
  votePost: (...args) => PostService.votePost(...args),
  listComments: (...args) => PostService.listComments(...args),
  createComment: (...args) => PostService.createComment(...args),
  deleteComment: (...args) => PostService.deleteComment(...args),
  toggleFollow: (...args) => SocialService.toggleFollow(...args),
  toggleBookmark: (...args) => BookmarkService.toggleBookmark(...args),
  listFollowing: (...args) => SocialService.listFollowing(...args),
  getProfile: (...args) => ProfileService.getProfile(...args),
  updateProfile: (...args) => ProfileService.updateProfile(...args),
};
