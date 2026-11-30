/**
 * GET  /api/documents  — 공개 목록 (최신 등록순)
 * POST /api/documents  — 관리자 등록 (multipart: org, title, title_en, description, original_url, translation_url, cover) · write:documents
 */
import { gateMenuAccess } from '../../_shared/admin-permissions.js';
import { hasPostImageBucket } from '../../_shared/image-storage.js';
import {
  DOCUMENT_COLUMNS, json, fail, readFields, toPublicRow, readCover, putCover,
} from '../../_shared/scout-documents.js';

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const { results } = await env.DB.prepare(
    `SELECT ${DOCUMENT_COLUMNS} FROM scout_documents ORDER BY created_at DESC, id DESC`
  ).all();
  return json({ items: (results || []).map((row) => toPublicRow(row, origin)) }, 200, { 'Cache-Control': 'no-store' });
}

export async function onRequestPost({ request, env }) {
  const gate = await gateMenuAccess(request, env, 'documents', 'write');
  if (gate) return gate;
  if (!hasPostImageBucket(env)) return fail('파일 저장소(R2)가 연결돼 있지 않습니다.', 503);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail('업로드 형식이 올바르지 않습니다.');
  }
  const fields = readFields({
    org: form.get('org'), title: form.get('title'), title_en: form.get('title_en'), description: form.get('description'),
    original_url: form.get('original_url'), translation_url: form.get('translation_url'),
  });
  if (fields.error) return fail(fields.error);
  const cover = readCover(form.get('cover'));
  if (cover.error) return fail(cover.error);

  const coverKey = await putCover(env, cover);
  try {
    const row = await env.DB.prepare(
      `INSERT INTO scout_documents (org, title, title_en, description, cover_key, original_url, translation_url) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING ${DOCUMENT_COLUMNS}`
    ).bind(fields.org, fields.title, fields.title_en, fields.description, coverKey, fields.original_url, fields.translation_url).first();
    return json({ item: toPublicRow(row, new URL(request.url).origin) }, 201);
  } catch (err) {
    // DB 저장이 실패하면 방금 올린 표지를 남기지 않는다.
    await env.POST_IMAGES.delete(coverKey).catch(() => {});
    console.error('POST /api/documents error:', err);
    return fail('문서 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.', 500);
  }
}
