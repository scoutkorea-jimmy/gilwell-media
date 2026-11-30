/**
 * Admin · 스카우트 문서 (/documents) — 표지 업로드 + 원문·번역본 구글 드라이브 링크 등록, 수정, 삭제.
 * API: /api/documents (GET 공개 / POST 등록), /api/documents/:id (PUT / DELETE). 권한 슬러그 documents.
 */
(function () {
  'use strict';

  var ORG_LABELS = { wosm: '세계스카우트연맹 (WOSM)', apr: '아시아태평양지역 (APR)', ksa: '한국스카우트연맹' };
  var form = document.getElementById('doc-upload-form');
  var wrap = document.getElementById('doc-list-wrap');
  if (!form || !wrap) return;

  function toast(msg, kind) {
    if (window.GW && typeof window.GW.showToast === 'function') return window.GW.showToast(msg, kind || 'success');
    window.alert(msg);
  }

  function canWrite() {
    var me = window.AccountAdmin && window.AccountAdmin.currentMe && window.AccountAdmin.currentMe();
    return !!(me && (me.role === 'owner' || me.role === 'full' || ((me.permissions && me.permissions.permissions) || []).indexOf('write:documents') >= 0));
  }

  async function request(url, opts) {
    var res = await fetch(url, Object.assign({ credentials: 'same-origin' }, opts || {}));
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || ('요청 실패 (' + res.status + ')'));
    return data;
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }

  function orgSelect(value) {
    var select = el('select', { class: 'v3-select', 'aria-label': '발행 기관' });
    Object.keys(ORG_LABELS).forEach(function (key) {
      var opt = el('option', { value: key }, ORG_LABELS[key]);
      if (key === value) opt.selected = true;
      select.appendChild(opt);
    });
    return select;
  }

  function renderRow(item, writable) {
    var row = el('div', { class: 'doc-admin-row' });
    row.style.cssText = 'display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--gray-200,#e5e5e5);flex-wrap:wrap;';
    var img = el('img', { src: item.cover_url, alt: '', width: '56', height: '78', loading: 'lazy' });
    img.style.cssText = 'width:56px;height:78px;object-fit:cover;border:1px solid var(--gray-200,#e5e5e5);';
    row.appendChild(img);
    var fields = el('div');
    fields.style.cssText = 'flex:1 1 320px;display:grid;gap:6px;';
    var titleEn = el('input', { class: 'v3-input', type: 'text', maxlength: '200', 'aria-label': '원문명 (영어)', placeholder: '원문명 (영어)' });
    titleEn.value = item.title_en || '';
    var title = el('input', { class: 'v3-input', type: 'text', maxlength: '200', 'aria-label': '국문 제목', placeholder: '국문 제목' });
    title.value = item.title;
    var desc = el('textarea', { class: 'v3-input', rows: '3', maxlength: '300', 'aria-label': '문서 설명', placeholder: '문서 설명 (300자 이내)' });
    desc.value = item.description || '';
    var original = el('input', { class: 'v3-input', type: 'url', 'aria-label': '원문 링크', placeholder: '원문 링크 (https://drive.google.com/…)' });
    original.value = item.original_url || '';
    var translation = el('input', { class: 'v3-input', type: 'url', 'aria-label': '번역본 링크', placeholder: '번역본 링크 (https://drive.google.com/…)' });
    translation.value = item.translation_url || '';
    fields.append(titleEn, title, desc, original, translation);
    var org = orgSelect(item.org);
    var save = el('button', { type: 'button', class: 'v3-btn v3-btn-sm' }, '저장');
    var del = el('button', { type: 'button', class: 'v3-btn v3-btn-sm v3-btn-danger' }, '삭제');
    [titleEn, title, desc, original, translation, org, save, del].forEach(function (n) { n.disabled = !writable; });
    save.addEventListener('click', async function () {
      save.disabled = true;
      try {
        await request('/api/documents/' + item.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ org: org.value, title: title.value, title_en: titleEn.value, description: desc.value, original_url: original.value, translation_url: translation.value }),
        });
        toast('저장했습니다.');
        load();
      } catch (err) { toast(err.message, 'error'); save.disabled = false; }
    });
    del.addEventListener('click', async function () {
      if (!window.confirm('"' + item.title + '" 문서를 삭제할까요? 올린 표지도 함께 지워지며 되돌릴 수 없습니다. 구글 드라이브의 파일은 그대로 남습니다.')) return;
      del.disabled = true;
      try {
        await request('/api/documents/' + item.id, { method: 'DELETE' });
        toast('삭제했습니다.');
        load();
      } catch (err) { toast(err.message, 'error'); del.disabled = false; }
    });
    [fields, org, save, del].forEach(function (n) { row.appendChild(n); });
    return row;
  }

  async function load() {
    try {
      var data = await request('/api/documents');
      var items = data.items || [];
      var writable = canWrite();
      wrap.replaceChildren();
      if (!items.length) { wrap.appendChild(el('p', { class: 'v3-inline-meta' }, '등록된 문서가 없습니다.')); return; }
      items.forEach(function (item) { wrap.appendChild(renderRow(item, writable)); });
    } catch (err) {
      wrap.replaceChildren(el('p', { class: 'v3-inline-meta' }, '목록을 불러오지 못했습니다: ' + err.message));
    }
  }

  // ── 번역 요청 접수함 ──
  var requestWrap = document.getElementById('doc-request-wrap');
  var REQUEST_STATUS = { new: '새 요청', in_progress: '진행 중', done: '완료', declined: '반려' };

  // D1 datetime('now') 는 UTC 'YYYY-MM-DD HH:MM:SS'. 관리자 표 형식(KST YYYY-MM-DD HH:MM)으로 바꾼다.
  function kst(utc) {
    var t = Date.parse(String(utc || '').replace(' ', 'T') + 'Z');
    return isNaN(t) ? '' : new Date(t + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') + ' KST';
  }

  function renderRequest(item, writable) {
    var row = el('div', { class: 'doc-request-row' });
    row.style.cssText = 'display:grid;gap:6px;padding:12px 0;border-top:1px solid var(--gray-200,#e5e5e5);';
    var head = el('div');
    head.style.cssText = 'display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;';
    head.appendChild(el('strong', null, item.title));
    head.appendChild(el('span', { class: 'v3-inline-meta' }, kst(item.created_at)));
    row.appendChild(head);
    if (item.source_url) row.appendChild(el('a', { href: item.source_url, target: '_blank', rel: 'noopener noreferrer' }, item.source_url));
    if (item.message) { var msg = el('p', null, item.message); msg.style.cssText = 'margin:0;white-space:pre-line;'; row.appendChild(msg); }
    if (item.requester_name || item.requester_email) {
      row.appendChild(el('span', { class: 'v3-inline-meta' }, '요청자: ' + [item.requester_name, item.requester_email].filter(Boolean).join(' · ')));
    }
    var actions = el('div');
    actions.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;';
    var select = el('select', { class: 'v3-select', 'aria-label': '처리 상태' });
    select.style.cssText = 'width:auto;';
    Object.keys(REQUEST_STATUS).forEach(function (key) {
      var opt = el('option', { value: key }, REQUEST_STATUS[key]);
      if (key === item.status) opt.selected = true;
      select.appendChild(opt);
    });
    var del = el('button', { type: 'button', class: 'v3-btn v3-btn-sm v3-btn-danger' }, '삭제');
    select.disabled = del.disabled = !writable;
    select.addEventListener('change', async function () {
      var closing = select.value === 'done' || select.value === 'declined';
      if (closing && (item.requester_name || item.requester_email) &&
          !window.confirm('완료·반려로 바꾸면 요청자 연락처가 지워집니다. 답장이 필요하면 먼저 보내 주세요. 계속할까요?')) {
        select.value = item.status; return;
      }
      select.disabled = true;
      try {
        await request('/api/documents/requests/' + item.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: select.value }) });
        toast('상태를 바꿨습니다.');
        loadRequests();
      } catch (err) { toast(err.message, 'error'); select.value = item.status; select.disabled = false; }
    });
    del.addEventListener('click', async function () {
      if (!window.confirm('"' + item.title + '" 요청을 삭제할까요? 되돌릴 수 없습니다.')) return;
      del.disabled = true;
      try {
        await request('/api/documents/requests/' + item.id, { method: 'DELETE' });
        toast('삭제했습니다.');
        loadRequests();
      } catch (err) { toast(err.message, 'error'); del.disabled = false; }
    });
    actions.append(select, del);
    row.appendChild(actions);
    return row;
  }

  async function loadRequests() {
    try {
      var data = await request('/api/documents/requests');
      var items = data.items || [];
      requestWrap.replaceChildren();
      if (!items.length) { requestWrap.appendChild(el('p', { class: 'v3-inline-meta' }, '들어온 번역 요청이 없습니다.')); return; }
      var writable = canWrite();
      items.forEach(function (item) { requestWrap.appendChild(renderRequest(item, writable)); });
    } catch (err) {
      requestWrap.replaceChildren(el('p', { class: 'v3-inline-meta' }, '요청 목록을 불러오지 못했습니다: ' + err.message));
    }
  }

  var descInput = document.getElementById('doc-description');
  var descCount = document.getElementById('doc-description-count');
  function syncCount() { descCount.textContent = Array.from(descInput.value).length + '/300자 · 150~300자 권장'; }
  descInput.addEventListener('input', syncCount);

  // 서버 한도와 같은 값. 고르는 즉시 안내해 잘못된 파일을 보내지 않게 한다.
  var COVER_MAX = 5 * 1024 * 1024;
  var COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  var coverInput = document.getElementById('doc-cover');
  function checkCover() {
    var file = coverInput.files && coverInput.files[0];
    var ok = !file || (file.size <= COVER_MAX && COVER_TYPES.indexOf(file.type) >= 0);
    if (!ok) { toast('표지는 JPG·PNG·WebP, 5MB 이하만 올릴 수 있습니다.', 'error'); coverInput.value = ''; }
    return ok;
  }
  var preview = el('img', { alt: '선택한 표지 미리보기', width: '72', height: '102', hidden: '' });
  preview.style.cssText = 'width:72px;height:102px;object-fit:cover;margin-top:8px;border:1px solid var(--gray-200,#e5e5e5);';
  coverInput.insertAdjacentElement('afterend', preview);
  coverInput.addEventListener('change', function () {
    if (preview.src) URL.revokeObjectURL(preview.src);
    var file = checkCover() && coverInput.files[0];
    if (file) { preview.src = URL.createObjectURL(file); preview.hidden = false; } else { preview.removeAttribute('src'); preview.hidden = true; }
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!canWrite()) { toast('스카우트 문서 쓰기 권한이 없습니다.', 'error'); return; }
    if (!checkCover()) return;
    if (!form.original_url.value.trim() && !form.translation_url.value.trim()) { toast('원문 또는 번역본 링크를 하나 이상 넣어 주세요.', 'error'); return; }
    var btn = document.getElementById('doc-upload-btn');
    btn.disabled = true;
    btn.textContent = '등록하는 중…';
    try {
      await request('/api/documents', { method: 'POST', body: new FormData(form) });
      form.reset();
      syncCount();
      coverInput.dispatchEvent(new Event('change'));
      toast('문서를 등록했습니다.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '등록';
    }
  });

  document.addEventListener('gw:admin-panel-shown', function (e) {
    if (e.detail && e.detail.panel === 'documents') {
      form.querySelectorAll('input, select, button').forEach(function (n) { n.disabled = !canWrite(); });
      load();
      loadRequests();
    }
  });
})();
