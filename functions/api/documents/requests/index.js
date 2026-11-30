/**
 * POST /api/documents/requests — 공개 '번역 요청하기' 접수 (JSON). IP·User-Agent 는 저장하지 않는다.
 * GET  /api/documents/requests — 관리자 접수 목록 · view:documents
 */
import { gateMenuAccess } from '../../../_shared/admin-permissions.js';
import { enforceRateLimit, getClientIp, rateLimitResponse } from '../../../_shared/rate-limit.js';
import { isLikelyNonHumanRequest } from '../../../_shared/engagement.js';
import { json, fail, readRequestFields, REQUEST_COLUMNS } from '../../../_shared/scout-documents.js';

export async function onRequestPost({ request, env }) {
  if (isLikelyNonHumanRequest(request)) return fail('요청을 처리할 수 없습니다.', 403);
  // 5 / hour / IP — 기념품 도감 댓글과 같은 기준. IP 는 횟수 제한 버킷에만 쓰고 요청 행에는 남기지 않는다.
  const rl = await enforceRateLimit(env, { route: 'doc-request', identity: getClientIp(request), limit: 5, windowSeconds: 3600 });
  if (!rl.ok) return rateLimitResponse(rl, '번역 요청이 너무 많습니다. 1시간 후 다시 시도해 주세요.');

  let body;
  try { body = await request.json(); } catch { return fail('요청 형식이 올바르지 않습니다.'); }
  if (!body || typeof body !== 'object') return fail('요청 형식이 올바르지 않습니다.');
  // 사람에게는 보이지 않는 칸. 채워져 있으면 자동 입력으로 보고 저장하지 않되 성공처럼 응답한다.
  if (String(body.website || '').trim()) return json({ ok: true }, 201);
  const fields = readRequestFields(body);
  if (fields.error) return fail(fields.error);

  await env.DB.prepare(
    'INSERT INTO scout_document_requests (title, source_url, message, requester_name, requester_email) VALUES (?, ?, ?, ?, ?)'
  ).bind(fields.title, fields.source_url, fields.message, fields.requester_name, fields.requester_email).run();
  return json({ ok: true }, 201);
}

export async function onRequestGet({ request, env }) {
  const gate = await gateMenuAccess(request, env, 'documents', 'view');
  if (gate) return gate;
  const { results } = await env.DB.prepare(
    `SELECT ${REQUEST_COLUMNS} FROM scout_document_requests ORDER BY CASE status WHEN 'new' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, created_at DESC, id DESC LIMIT 200`
  ).all();
  return json({ items: results || [] }, 200, { 'Cache-Control': 'no-store' });
}
