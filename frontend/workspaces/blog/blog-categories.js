export const BLOG_CATEGORIES = Object.freeze([
  'General',
  'Tech',
  'Life Style',
  'Finance',
]);

export function isBlogCategory(value) {
  return BLOG_CATEGORIES.includes(value);
}
