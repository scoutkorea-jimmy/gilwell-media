// /api/documents — 스카우트 문서 등록(표지 + 드라이브 링크)·수정·삭제와 권한 게이트.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import './register-rust-wasm.mjs';
import { createToken } from '../functions/_shared/auth.js';
import { onRequestGet as list, onRequestPost as upload } from '../functions/api/documents/index.js';
import { onRequestPut as update, onRequestDelete as remove } from '../functions/api/documents/[id].js';

const SECRET = 'isolated-scout-documents-test-only';
const MIGRATION = readFileSync(new URL('../db/migration_078_scout_documents.sql', import.meta.url), 'utf8');

function fixture(permissions, sharedSqlite) {
  const sqlite = sharedSqlite || new DatabaseSync(':memory:');
  if (!sharedSqlite) sqlite.exec(MIGRATION);
  const user = { id: 9, role: 'member', status: 'active', username: 'synthetic_docs', token_min_iat: 0, permissions: JSON.stringify({ access_admin: true, permissions }) };
  const DB = Object.assign(new (class D1Database {})(), {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() { if (sql.includes('FROM admin_users')) return user; return sqlite.prepare(sql).get(...args) || null; },
        async all() { return { results: sqlite.prepare(sql).all(...args) }; },
        async run() { sqlite.prepare(sql).run(...args); return { success: true }; },
      };
    },
  });
  const objects = new Map();
  const POST_IMAGES = {
    async put(key, bytes, opts) { objects.set(key, { bytes, opts }); },
    async delete(keys) { for (const k of [].concat(keys)) objects.delete(k); },
  };
  return { env: { DB, POST_IMAGES, ADMIN_SECRET: SECRET }, objects, user, sqlite };
}

async function req(f, path, method, body) {
  const token = await createToken(SECRET, { role: 'member', uid: f.user.id, username: f.user.username });
  const headers = { Cookie: 'admin_token=' + token };
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  return new Request('https://synthetic.invalid' + path, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) });
}

function uploadForm(overrides = {}) {
  const form = new FormData();
  const values = { org: 'wosm', title: '회원국을 위한 위기대응 커뮤니케이션 매뉴얼', title_en: 'Crisis Communication Manual', description: '설명', original_url: 'https://drive.google.com/file/d/orig/view', translation_url: 'https://drive.google.com/file/d/ko/view', ...overrides };
  for (const [k, v] of Object.entries(values)) form.set(k, v);
  if (!('cover' in overrides)) form.set('cover', new File([new Uint8Array([1, 2, 3])], 'c.png', { type: 'image/png' }));
  return form;
}

test('view-only 권한으로는 업로드·수정·삭제할 수 없다', async () => {
  const f = fixture(['view:documents']);
  assert.equal((await upload({ request: await req(f, '/api/documents', 'POST', uploadForm()), env: f.env })).status, 403);
  assert.equal((await update({ request: await req(f, '/api/documents/1', 'PUT', { org: 'ksa', title: 'x' }), env: f.env, params: { id: '1' } })).status, 403);
  assert.equal((await remove({ request: await req(f, '/api/documents/1', 'DELETE'), env: f.env, params: { id: '1' } })).status, 403);
  assert.equal(f.objects.size, 0);
});

test('잘못된 입력은 파일을 저장하지 않고 거절한다', async () => {
  const f = fixture(['write:documents']);
  const bad = [
    { org: 'wagggs' },
    { title: '  ' },
    { description: '가'.repeat(301) },
    { original_url: '', translation_url: '' },
    { translation_url: 'javascript:alert(1)' },
    { original_url: 'http://drive.google.com/x' },
    { cover: new File([new Uint8Array([1])], 'x.svg', { type: 'image/svg+xml' }) },
  ];
  for (const overrides of bad) {
    const res = await upload({ request: await req(f, '/api/documents', 'POST', uploadForm(overrides)), env: f.env });
    assert.equal(res.status, 400, JSON.stringify(Object.keys(overrides)));
  }
  assert.equal(f.objects.size, 0);
});

test('업로드 → 공개 목록 → 수정 → 삭제', async () => {
  const f = fixture(['write:documents']);
  const created = await upload({ request: await req(f, '/api/documents', 'POST', uploadForm({ description: '가'.repeat(300) })), env: f.env });
  assert.equal(created.status, 201);
  const { item } = await created.json();
  assert.equal(item.title_en, 'Crisis Communication Manual');
  assert.equal(f.objects.size, 1);
  assert.equal(item.translation_url, 'https://drive.google.com/file/d/ko/view');

  const publicList = await (await list({ request: new Request('https://synthetic.invalid/api/documents'), env: f.env })).json();
  assert.equal(publicList.items.length, 1);
  assert.match(publicList.items[0].cover_url, /^https:\/\/synthetic\.invalid\/api\/images\/document-/);

  const edited = await update({ request: await req(f, '/api/documents/' + item.id, 'PUT', { org: 'ksa', title: '새 제목', title_en: '', description: '', original_url: 'https://drive.google.com/file/d/orig/view', translation_url: '' }), env: f.env, params: { id: String(item.id) } });
  assert.equal(edited.status, 200);
  assert.deepEqual(((await edited.json()).item), { ...item, org: 'ksa', title: '새 제목', title_en: '', description: '', translation_url: '' });

  const deleted = await remove({ request: await req(f, '/api/documents/' + item.id, 'DELETE'), env: f.env, params: { id: String(item.id) } });
  assert.equal(deleted.status, 200);
  assert.equal(f.objects.size, 0);
  assert.equal((await remove({ request: await req(f, '/api/documents/' + item.id, 'DELETE'), env: f.env, params: { id: String(item.id) } })).status, 404);
});

// ── 번역 요청 ──
import { onRequestPost as submitRequest, onRequestGet as listRequests } from '../functions/api/documents/requests/index.js';
import { onRequestPut as setRequestStatus, onRequestDelete as deleteRequest } from '../functions/api/documents/requests/[id].js';

let ipSeq = 0;
function publicReq(body, ua = 'Mozilla/5.0 Synthetic', ip = '203.0.113.' + (++ipSeq)) {
  return new Request('https://synthetic.invalid/api/documents/requests', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua, 'CF-Connecting-IP': ip }, body: JSON.stringify(body),
  });
}

test('번역 요청: 검증·봇 차단·허니팟', async () => {
  const f = fixture([]);
  const bad = [
    {},
    { title: 'x', source_url: 'javascript:alert(1)' },
    { title: 'x', message: '가'.repeat(501) },
    { title: 'x', requester_email: 'not-an-email', consent: true },
    { title: 'x', requester_email: 'a@b.co' },
  ];
  for (const body of bad) assert.equal((await submitRequest({ request: publicReq(body), env: f.env })).status, 400, JSON.stringify(body));
  assert.equal((await submitRequest({ request: publicReq({ title: 'x' }, 'Googlebot/2.1'), env: f.env })).status, 403);
  assert.equal((await submitRequest({ request: publicReq({ title: 'spam', website: 'http://spam' }), env: f.env })).status, 201);
  const admin = fixture(['view:documents'], f.sqlite);
  const list = await (await listRequests({ request: await req(admin, '/api/documents/requests', 'GET'), env: admin.env })).json();
  assert.equal(list.items.length, 0, '허니팟 요청은 저장하지 않는다');
});

test('번역 요청: 접수 → 관리자 목록 → 완료 시 연락처 삭제 → 삭제', async () => {
  const f = fixture(['write:documents', 'view:documents']);
  const created = await submitRequest({ request: publicReq({ title: 'Youth Programme Policy', source_url: 'https://www.scout.org/x', message: '번역 부탁', requester_name: '홍길동', requester_email: 'a@b.co', consent: true }), env: f.env });
  assert.equal(created.status, 201);
  assert.equal((await listRequests({ request: new Request('https://synthetic.invalid/api/documents/requests'), env: f.env })).status, 401);
  const viewOnly = fixture(['view:documents'], f.sqlite);
  const [item] = (await (await listRequests({ request: await req(viewOnly, '/api/documents/requests', 'GET'), env: viewOnly.env })).json()).items;
  assert.equal(item.requester_email, 'a@b.co');
  assert.equal((await setRequestStatus({ request: await req(viewOnly, '/x', 'PUT', { status: 'done' }), env: viewOnly.env, params: { id: String(item.id) } })).status, 403);

  const progress = await (await setRequestStatus({ request: await req(f, '/x', 'PUT', { status: 'in_progress' }), env: f.env, params: { id: String(item.id) } })).json();
  assert.equal(progress.item.requester_email, 'a@b.co');
  const done = await (await setRequestStatus({ request: await req(f, '/x', 'PUT', { status: 'done' }), env: f.env, params: { id: String(item.id) } })).json();
  assert.equal(done.item.status, 'done');
  assert.equal(done.item.requester_name, '');
  assert.equal(done.item.requester_email, '');
  assert.equal((await setRequestStatus({ request: await req(f, '/x', 'PUT', { status: 'archived' }), env: f.env, params: { id: String(item.id) } })).status, 400);
  assert.equal((await deleteRequest({ request: await req(f, '/x', 'DELETE'), env: f.env, params: { id: String(item.id) } })).status, 200);
  assert.equal((await deleteRequest({ request: await req(f, '/x', 'DELETE'), env: f.env, params: { id: String(item.id) } })).status, 404);
});

test('번역 요청: 같은 IP 는 1시간에 5회까지만 받는다', async () => {
  const f = fixture([]);
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await submitRequest({ request: publicReq({ title: '문서 ' + i }, undefined, '198.51.100.7'), env: f.env })).status);
  assert.deepEqual(statuses, [201, 201, 201, 201, 201, 429]);
});
