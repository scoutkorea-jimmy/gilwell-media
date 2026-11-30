/**
 * PUT    /api/documents/requests/:id — 처리 상태 변경 ({ status }) · write:documents
 *        done·declined 로 바꾸면 요청자 이름·이메일을 지운다 (처리 완료 후 연락처 즉시 파기).
 * DELETE /api/documents/requests/:id — 요청 삭제 · write:documents
 */
import { gateMenuAccess } from '../../../_shared/admin-permissions.js';
import { json, fail, REQUEST_STATUSES, REQUEST_COLUMNS } from '../../../_shared/scout-documents.js';

function parseId(params) {
  const id = Number(params.id);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

export async function onRequestPut({ request, env, params }) {
  const gate = await gateMenuAccess(request, env, 'documents', 'write');
  if (gate) return gate;
  const id = parseId(params);
  if (!id) return fail('잘못된 요청 번호입니다.', 404);
  let body;
  try { body = await request.json(); } catch { return fail('요청 형식이 올바르지 않습니다.'); }
  const status = String(body?.status || '');
  if (!REQUEST_STATUSES.includes(status)) return fail('처리 상태를 선택해 주세요.');
  const closed = status === 'done' || status === 'declined';
  const row = await env.DB.prepare(
    `UPDATE scout_document_requests SET status = ?,
       requester_name = CASE WHEN ? THEN '' ELSE requester_name END,
       requester_email = CASE WHEN ? THEN '' ELSE requester_email END,
       updated_at = datetime('now')
     WHERE id = ? RETURNING ${REQUEST_COLUMNS}`
  ).bind(status, closed ? 1 : 0, closed ? 1 : 0, id).first();
  if (!row) return fail('요청을 찾을 수 없습니다.', 404);
  return json({ item: row });
}

export async function onRequestDelete({ request, env, params }) {
  const gate = await gateMenuAccess(request, env, 'documents', 'write');
  if (gate) return gate;
  const id = parseId(params);
  if (!id) return fail('잘못된 요청 번호입니다.', 404);
  const row = await env.DB.prepare('DELETE FROM scout_document_requests WHERE id = ? RETURNING id').bind(id).first();
  if (!row) return fail('요청을 찾을 수 없습니다.', 404);
  return json({ ok: true });
}
