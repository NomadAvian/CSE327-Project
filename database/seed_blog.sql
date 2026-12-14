INSERT INTO users (username, email, password_salt, password_hash)
VALUES
  ('walid', 'walid@andesite.dev', UNHEX('072c4c262846c816aa05b68924b5667a'),
   '9adcc7b85ad3460c756ad13e179066227c078aabc82c2b5a77b08dd89da63a71a72514c962e0ef8a4514c31bc7fd4be4fec669a90c94a124b1a3eb492d3e0a09'),
  ('ajwad', 'ajwad@andesite.dev', UNHEX('d844945f73bfbb4542a6f098d6b74ac3'),
   '7a5fbaa40fe87c92b08cbfa6a0a2e36eeed72fd299f9a80fe41576438c1c81bf9d92c1d39ab6f6039a39b9f7bc3ac44aa2c31998d061bd00328efe34a33a497c'),
  ('ashik', 'ashik@andesite.dev', UNHEX('6944d7937fe9e6caa30acfcdfc0dac46'),
   'e697df8eb429c98a081c2a2315d824b7dca656d67a78753ea955f9e4ec14aa6a1f4b445ec289c28155b7ee5ebf734556e90010bf73d450afb0cae5ff51d79167')
ON DUPLICATE KEY UPDATE
  password_salt = VALUES(password_salt),
  password_hash = VALUES(password_hash);

INSERT IGNORE INTO vaults (owner_id, name)
SELECT id, 'My Vault' FROM users
WHERE email IN ('walid@andesite.dev', 'ajwad@andesite.dev', 'ashik@andesite.dev');

INSERT IGNORE INTO folders (vault_id, name, kind)
SELECT v.id, 'Root', 'root'
FROM vaults v JOIN users u ON u.id = v.owner_id
WHERE u.email IN ('walid@andesite.dev', 'ajwad@andesite.dev', 'ashik@andesite.dev');

INSERT IGNORE INTO folders (vault_id, name, kind)
SELECT v.id, 'Trash', 'trash'
FROM vaults v JOIN users u ON u.id = v.owner_id
WHERE u.email IN ('walid@andesite.dev', 'ajwad@andesite.dev', 'ashik@andesite.dev');


INSERT INTO blog_posts (author_id, title, content, format, tags, category, status, published_at)
SELECT u.id,
'The quiet case for a smaller desk',
'# The quiet case for a smaller desk

A larger desk collects larger clutter. I moved to a 90 cm table six months ago, and my writing got faster.

## What changed

- The desk holds one screen, one keyboard, and one notebook.
- Everything else lives in a drawer.
- The empty space is the point.

## Why it works

A small surface forces a decision before you sit down. If the thing in your hand does not belong to the current task, it has nowhere to land.

The result is not minimalism for its own sake. It is a shorter path from sitting down to typing the first sentence.

## What I would keep

Keep the chair. Keep the lamp. Remove the rest.',
'markdown',
JSON_ARRAY('workspace', 'minimalism', 'writing'),
'Life Style',
'published',
'2026-11-19 09:00:00'
FROM users u
WHERE u.email = 'walid@andesite.dev'
  AND NOT EXISTS (
    SELECT 1 FROM blog_posts p
    WHERE p.author_id = u.id AND p.title = 'The quiet case for a smaller desk'
  );

INSERT INTO blog_posts (author_id, title, content, format, tags, category, status, published_at)
SELECT u.id,
'A calm budget for people who hate budgets',
'# A calm budget for people who hate budgets

Track four numbers, not forty. This method survived three job changes and one expensive laptop repair.

## The four numbers

1. Rent and bills
2. Food
3. Transport
4. Everything else

## The rule

The first three numbers are fixed. The fourth number is what you actually control.

If the fourth number runs out before the month ends, you stop. No spreadsheet, no category tree, no guilt.

## Why four

A budget with forty lines is a second job. A budget with four lines is a decision you can make in one minute.

Start with the four. Add a line only when a real cost keeps surprising you.',
'markdown',
JSON_ARRAY('money', 'budget', 'habits'),
'Finance',
'published',
'2026-11-24 09:00:00'
FROM users u
WHERE u.email = 'ajwad@andesite.dev'
  AND NOT EXISTS (
    SELECT 1 FROM blog_posts p
    WHERE p.author_id = u.id AND p.title = 'A calm budget for people who hate budgets'
  );

INSERT INTO blog_posts (author_id, title, content, format, tags, category, status, published_at)
SELECT u.id,
'Patterns you can actually see in a React codebase',
'# Patterns you can actually see in a React codebase

Strategy, Observer, and Decorator are not exam words. They show up as a renderer swap, a save badge, and a tab bar.

## Strategy in the editor

The editor holds a render strategy. Swap Markdown for plain text, and the preview changes without touching the component.

## Observer in the save badge

The workspace publishes an event when a note changes. An observer listens, debounces the save, and updates the badge.

## Decorator in the tabs

Each tab wraps the note view with a close button and an active state. The base view stays the same.

## The point

Patterns are names for shapes you already use. Learn the shape, and the name becomes useful.',
'markdown',
JSON_ARRAY('react', 'patterns', 'architecture'),
'Tech',
'published',
'2026-11-28 09:00:00'
FROM users u
WHERE u.email = 'ashik@andesite.dev'
  AND NOT EXISTS (
    SELECT 1 FROM blog_posts p
    WHERE p.author_id = u.id AND p.title = 'Patterns you can actually see in a React codebase'
  );

-- Give each seeded post an editable note in its author's My Vault.
INSERT INTO notes (vault_id, folder_id, title, content, format, tags)
SELECT v.id, root.id, p.title, p.content, p.format, p.tags
FROM blog_posts p
JOIN users u ON u.id = p.author_id
JOIN vaults v ON v.owner_id = u.id AND v.name = 'My Vault'
JOIN folders root ON root.vault_id = v.id AND root.kind = 'root'
WHERE p.title IN (
  'The quiet case for a smaller desk',
  'A calm budget for people who hate budgets',
  'Patterns you can actually see in a React codebase'
)
  AND p.source_note_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM notes n
    WHERE n.vault_id = v.id AND n.title = p.title AND n.content = p.content
  );

-- Link the existing posts so note edits update those same post rows.
UPDATE blog_posts p
JOIN users u ON u.id = p.author_id
JOIN vaults v ON v.owner_id = u.id AND v.name = 'My Vault'
JOIN notes n ON n.vault_id = v.id AND n.title = p.title AND n.content = p.content
SET p.source_note_id = n.id
WHERE p.title IN (
  'The quiet case for a smaller desk',
  'A calm budget for people who hate budgets',
  'Patterns you can actually see in a React codebase'
)
  AND p.source_note_id IS NULL;

-- ── Follows and bookmarks ─────────────────────────────────────────────────────

INSERT IGNORE INTO follows (follower_id, author_id)
SELECT f.id, a.id
FROM users f JOIN users a
WHERE (f.email = 'walid@andesite.dev' AND a.email IN ('ajwad@andesite.dev', 'ashik@andesite.dev'))
   OR (f.email = 'ajwad@andesite.dev' AND a.email = 'walid@andesite.dev')
   OR (f.email = 'ashik@andesite.dev' AND a.email = 'walid@andesite.dev');

INSERT IGNORE INTO bookmarks (user_id, post_id)
SELECT u.id, p.id
FROM users u JOIN blog_posts p
WHERE (u.email = 'walid@andesite.dev' AND p.title = 'A calm budget for people who hate budgets')
   OR (u.email = 'ajwad@andesite.dev' AND p.title = 'Patterns you can actually see in a React codebase')
   OR (u.email = 'ashik@andesite.dev' AND p.title = 'The quiet case for a smaller desk');
