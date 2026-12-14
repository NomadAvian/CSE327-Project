CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_salt BINARY(16) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'moderator') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vaults (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY vaults_owner_name (owner_id, name),
  CONSTRAINT vaults_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE folders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  vault_id BIGINT UNSIGNED NOT NULL,
  parent_folder_id BIGINT UNSIGNED NULL,
  parent_folder_kind ENUM('root', 'normal') NULL,
  name VARCHAR(255) NOT NULL,
  kind ENUM('root', 'normal', 'trash') NOT NULL DEFAULT 'normal',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY folders_vault_name (vault_id, name),
  UNIQUE KEY folders_vault_id (vault_id, id),
  UNIQUE KEY folders_vault_id_kind (vault_id, id, kind),
  INDEX folders_vault_kind (vault_id, kind),
  CONSTRAINT folders_kind_name_check CHECK (
    (kind = 'root' AND name = 'Root' AND parent_folder_id IS NULL AND parent_folder_kind IS NULL) OR
    (kind = 'trash' AND name = 'Trash' AND parent_folder_id IS NULL AND parent_folder_kind IS NULL) OR
    (kind = 'normal' AND name NOT IN ('Root', 'Trash') AND parent_folder_id IS NOT NULL AND parent_folder_kind IS NOT NULL)
  ),
  CONSTRAINT folders_parent_fk FOREIGN KEY (vault_id, parent_folder_id, parent_folder_kind)
    REFERENCES folders(vault_id, id, kind),
  CONSTRAINT folders_vault_fk FOREIGN KEY (vault_id) REFERENCES vaults(id)
);

CREATE TABLE notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  vault_id BIGINT UNSIGNED NOT NULL,
  folder_id BIGINT UNSIGNED NOT NULL,
  source_post_id BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL DEFAULT 'Untitled',
  content MEDIUMTEXT NOT NULL,
  format ENUM('markdown', 'plaintext', 'html') NOT NULL DEFAULT 'markdown',
  tags JSON NOT NULL DEFAULT (JSON_ARRAY()),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY notes_vault_id (vault_id, id),
  UNIQUE KEY notes_vault_source_post (vault_id, source_post_id),
  INDEX notes_vault_folder_updated (vault_id, folder_id, updated_at),
  CONSTRAINT notes_folder_fk FOREIGN KEY (vault_id, folder_id)
    REFERENCES folders(vault_id, id)
);

CREATE TABLE note_links (
  vault_id BIGINT UNSIGNED NOT NULL,
  source_note_id BIGINT UNSIGNED NOT NULL,
  target_note_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (source_note_id, target_note_id),
  INDEX note_links_vault_source (vault_id, source_note_id),
  INDEX note_links_vault_target (vault_id, target_note_id),
  CONSTRAINT note_links_source_fk FOREIGN KEY (vault_id, source_note_id)
    REFERENCES notes(vault_id, id) ON DELETE CASCADE,
  CONSTRAINT note_links_target_fk FOREIGN KEY (vault_id, target_note_id)
    REFERENCES notes(vault_id, id) ON DELETE CASCADE
);

CREATE TABLE blog_profiles (
  user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  bio TEXT NOT NULL,
  theme VARCHAR(40) NOT NULL DEFAULT 'light',
  font_family VARCHAR(80) NOT NULL DEFAULT 'system-ui',
  CONSTRAINT profiles_user_fk FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE blog_posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  author_id BIGINT UNSIGNED NOT NULL,
  source_note_id BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  format ENUM('markdown', 'plaintext', 'html') NOT NULL DEFAULT 'markdown',
  tags JSON NOT NULL DEFAULT (JSON_ARRAY()),
  category ENUM('General', 'Tech', 'Life Style', 'Finance') NOT NULL DEFAULT 'General',
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  published_at TIMESTAMP NULL,
  INDEX posts_status_published (status, published_at),
  INDEX posts_author (author_id),
  UNIQUE KEY posts_author_source_note (author_id, source_note_id),
  CONSTRAINT posts_author_fk FOREIGN KEY (author_id) REFERENCES users(id),
  CONSTRAINT posts_source_note_fk FOREIGN KEY (source_note_id) REFERENCES notes(id) ON DELETE SET NULL
);

ALTER TABLE notes
  ADD CONSTRAINT notes_source_post_fk FOREIGN KEY (source_post_id)
    REFERENCES blog_posts(id) ON DELETE CASCADE;

CREATE TABLE comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX comments_post_created (post_id, created_at),
  CONSTRAINT comments_post_fk FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE,
  CONSTRAINT comments_author_fk FOREIGN KEY (author_id) REFERENCES users(id)
);

CREATE TABLE post_votes (
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  direction TINYINT NOT NULL,
  PRIMARY KEY (post_id, user_id),
  CONSTRAINT votes_post_fk FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE,
  CONSTRAINT votes_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE follows (
  follower_id BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, author_id),
  CONSTRAINT follows_follower_fk FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT follows_author_fk FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE bookmarks (
  user_id BIGINT UNSIGNED NOT NULL,
  post_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, post_id),
  CONSTRAINT bookmarks_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT bookmarks_post_fk FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE
);

CREATE TABLE notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  recipient_id BIGINT UNSIGNED NOT NULL,
  actor_id BIGINT UNSIGNED NOT NULL,
  post_id BIGINT UNSIGNED NOT NULL,
  type ENUM('post_published', 'post_updated','post_unpublished') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TIMESTAMP NULL,
  INDEX notifications_recipient_unread (recipient_id, read_at, created_at),
  CONSTRAINT notifications_recipient_fk FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT notifications_actor_fk FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT notifications_post_fk FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE
);