/**
 * 공개 '스카우트 문서'(/documents) — 표지 이미지는 R2(POST_IMAGES)에 두고 /api/images/<key> 로 제공.
 * 문서 파일은 사이트에 올리지 않고 원문·번역본 구글 드라이브 링크만 D1 scout_documents 에 저장한다.
 */
import { buildImageRoute } from './image-storage.js';

export const DOCUMENT_ORGS = Object.freeze(['wosm', 'apr', 'ksa']);
export const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function json(payload, status = 200, extra = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}

export function fail(reason, status = 400) {
  return json({ error: reason }, status);
}

export function normalizeTitle(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 200);
}

// 공개 화면에 그대로 href 로 들어가므로 https 주소만 받는다 (javascript: 등 차단).
export function normalizeLink(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && raw.length <= 2000 ? url.href : null;
  } catch {
    return null;
  }
}

export const DESCRIPTION_MAX = 300;
export const DOCUMENT_COLUMNS = 'id, org, title, title_en, description, cover_key, original_url, translation_url, created_at';

// 기관·제목·설명·링크 공통 검사. 반환: { error } 또는 저장할 값
export function readFields(src) {
  const org = String(src.org || '');
  const title = normalizeTitle(src.title);
  const title_en = normalizeTitle(src.title_en);
  const description = String(src.description || '').replace(/\r\n?/g, '\n').trim();
  const original_url = normalizeLink(src.original_url);
  const translation_url = normalizeLink(src.translation_url);
  if (!DOCUMENT_ORGS.includes(org)) return { error: '발행 기관을 선택해 주세요.' };
  if (!title) return { error: '국문 제목을 입력해 주세요.' };
  if ([...description].length > DESCRIPTION_MAX) return { error: '문서 설명은 300자 이내로 입력해 주세요.' };
  if (original_url === null || translation_url === null) return { error: '링크는 https:// 로 시작하는 주소만 넣을 수 있습니다.' };
  if (!original_url && !translation_url) return { error: '원문 또는 번역본 링크를 하나 이상 넣어 주세요.' };
  return { org, title, title_en, description, original_url, translation_url };
}

export function toPublicRow(row, origin) {
  return {
    id: row.id,
    org: row.org,
    title: row.title,
    title_en: row.title_en || '',
    description: row.description || '',
    cover_url: buildImageRoute(origin, row.cover_key),
    original_url: row.original_url || '',
    translation_url: row.translation_url || '',
    created_at: row.created_at,
  };
}

// 표지 검사. 반환: { error } 또는 { body, contentType, ext }
export function readCover(file) {
  if (!file || typeof file.arrayBuffer !== 'function' || !file.size) return { error: '표지 이미지를 선택해 주세요.' };
  const ext = COVER_TYPES[String(file.type || '').toLowerCase()];
  if (!ext) return { error: '표지는 JPG·PNG·WebP 이미지만 올릴 수 있습니다.' };
  if (file.size > COVER_MAX_BYTES) return { error: '표지 이미지는 5MB 이하만 올릴 수 있습니다.' };
  return { body: file, contentType: file.type.toLowerCase(), ext };
}

export async function putCover(env, cover) {
  const key = `document-${crypto.randomUUID()}.${cover.ext}`;
  await env.POST_IMAGES.put(key, cover.body, {
    httpMetadata: { contentType: cover.contentType, cacheControl: 'public, max-age=31536000, immutable' },
  });
  return key;
}

// ── 번역 요청 ──────────────────────────────────────────────
export const REQUEST_STATUSES = Object.freeze(['new', 'in_progress', 'done', 'declined']);
export const REQUEST_MESSAGE_MAX = 500;
export const REQUEST_COLUMNS = 'id, title, source_url, message, requester_name, requester_email, status, created_at, updated_at';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 공개 요청 양식 검사. 반환: { error } 또는 저장할 값
export function readRequestFields(src) {
  const title = normalizeTitle(src.title);
  const source_url = normalizeLink(src.source_url);
  const message = String(src.message || '').replace(/\r\n?/g, '\n').trim();
  const requester_name = normalizeTitle(src.requester_name).slice(0, 50);
  const requester_email = String(src.requester_email || '').trim().slice(0, 254);
  if (!title) return { error: '번역을 원하는 문서명을 입력해 주세요.' };
  if (source_url === null) return { error: '원문 링크는 https:// 로 시작하는 주소만 넣을 수 있습니다.' };
  if ([...message].length > REQUEST_MESSAGE_MAX) return { error: '요청 내용은 500자 이내로 입력해 주세요.' };
  if (requester_email && !EMAIL_RE.test(requester_email)) return { error: '이메일 주소 형식을 확인해 주세요.' };
  if ((requester_email || requester_name) && src.consent !== true && src.consent !== 'on') {
    return { error: '연락처를 남기려면 개인정보 수집·이용에 동의해 주세요.' };
  }
  return { title, source_url, message, requester_name, requester_email };
}
