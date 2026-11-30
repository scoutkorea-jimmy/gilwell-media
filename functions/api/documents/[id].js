/**
 * PUT    /api/documents/:id — 기관·제목·원문명·설명·링크 수정 (JSON) · write:documents
 * DELETE /api/documents/:id — 행과 R2 표지 삭제 · write:documents
 */
import { gateMenuAccess } from '../../_shared/admin-permissions.js';
import { DOCUMENT_COLUMNS, json, fail, readFields, toPublicRow } from '../../_shared/scout-documents.js';

function parseId(params) {
  const id = Number(params.id);
  return Number.isInteger(id) && id > 0 ? id : 0;
}

export async function onRequestPut({ request, env, params }) {
  const gate = await gateMenuAccess(request, env, 'documents', 'write');
  if (gate) return gate;
  const id = parseId(params);
  if (!id) return fail('잘못된 문서 번호입니다.', 404);
  let body;
  try { body = await request.json(); } catch { return fail('요청 형식이 올바르지 않습니다.'); }
  const fields = readFields(body && typeof body === 'object' ? body : {});
  if (fields.error) return fail(fields.error);
  const row = await env.DB.prepare(
    `UPDATE scout_documents SET org = ?, title = ?, title_en = ?, description = ?, original_url = ?, translation_url = ?, updated_at = datetime('now') WHERE id = ? RETURNING ${DOCUMENT_COLUMNS}`
  ).bind(fields.org, fields.title, fields.title_en, fields.description, fields.original_url, fields.translation_url, id).first();
  if (!row) return fail('문서를 찾을 수 없습니다.', 404);
  return json({ item: toPublicRow(row, new URL(request.url).origin) });
}

export async function onRequestDelete({ request, env, params }) {
  const gate = await gateMenuAccess(request, env, 'documents', 'write');
  if (gate) return gate;
  const id = parseId(params);
  if (!id) return fail('잘못된 문서 번호입니다.', 404);
  const row = await env.DB.prepare('DELETE FROM scout_documents WHERE id = ? RETURNING cover_key').bind(id).first();
  if (!row) return fail('문서를 찾을 수 없습니다.', 404);
  if (env.POST_IMAGES) await env.POST_IMAGES.delete(row.cover_key).catch((err) => console.error('document file delete failed:', err));
  return json({ ok: true });
}
