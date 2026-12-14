-- Local development only. Both demo accounts use 123456.
BEGIN;

INSERT INTO users (login_id, nickname, role, password_hash)
VALUES
    ('teacher01', '测试老师', 2, '$2b$12$hR4eZoprgSEKhx7oiXpxfOft88qVecAxhDgynaR1lLDWqE3ySAqSa'),
    ('student01', '测试学生', 1, '$2b$12$8BWCyWX8Ik/vR3IuzRm3ZOtjp9Y7oOmfzmvL.hDx33LG4KysNmpy6')
ON CONFLICT (login_id) DO NOTHING;

INSERT INTO classes (owner, name)
SELECT t.id, '阅读测试班'
FROM users t
WHERE t.login_id = 'teacher01' AND t.role = 2
  AND NOT EXISTS (
      SELECT 1 FROM classes
      WHERE owner = t.id AND name = '阅读测试班' AND deleted_at IS NULL
  );

INSERT INTO class_members (class_id, user_id)
SELECT c.id, s.id
FROM classes c
JOIN users t ON t.id = c.owner
JOIN users s ON s.login_id = 'student01' AND s.role = 1
WHERE t.login_id = 'teacher01' AND t.role = 2
  AND c.name = '阅读测试班' AND c.deleted_at IS NULL
ON CONFLICT DO NOTHING;

COMMIT;
