-- migration_078_scout_documents.sql
-- 공개 '스카우트 문서'(/documents) 목록. 표지 이미지는 R2(POST_IMAGES)에 두고 이 표에는 키만,
-- 문서 파일은 사이트에 올리지 않고 원문·번역본 구글 드라이브 링크만 둔다(둘 중 하나 이상).
-- org: wosm(세계스카우트연맹) / apr(아시아태평양지역) / ksa(한국스카우트연맹)
CREATE TABLE IF NOT EXISTS scout_documents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  org        TEXT NOT NULL CHECK (org IN ('wosm', 'apr', 'ksa')),
  title      TEXT NOT NULL,                 -- 국문 제목(번역 제목)
  title_en   TEXT NOT NULL DEFAULT '',      -- 원문명(영어), 한국연맹 문서는 비워 둔다
  description TEXT NOT NULL DEFAULT '',     -- 문서 설명 300자 이내
  cover_key  TEXT NOT NULL,
  original_url    TEXT NOT NULL DEFAULT '',  -- 원문 링크 (https)
  translation_url TEXT NOT NULL DEFAULT '',  -- 번역본 링크 (https)
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scout_documents_org_created ON scout_documents (org, created_at DESC);

-- 공개 '번역 요청하기' 접수함. IP·User-Agent 는 저장하지 않는다.
-- 연락처(이름·이메일)는 선택이며, 상태를 done/declined 로 바꾸면 API 가 비운다.
CREATE TABLE IF NOT EXISTS scout_document_requests (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL,                 -- 요청 문서명
  source_url      TEXT NOT NULL DEFAULT '',      -- 원문 링크 (https, 선택)
  message         TEXT NOT NULL DEFAULT '',      -- 요청 사유·메모 (500자 이내)
  requester_name  TEXT NOT NULL DEFAULT '',
  requester_email TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'done', 'declined')),
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scout_document_requests_status_created ON scout_document_requests (status, created_at DESC);
