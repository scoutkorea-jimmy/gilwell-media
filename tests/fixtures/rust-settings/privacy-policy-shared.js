/**
 * Gilwell Media · Privacy Policy storage + default content
 *
 * The policy body is stored in `settings(key='privacy_policy_html')` as a
 * single HTML blob rendering inside <main> on /privacy. On fresh deploys or
 * if the setting is empty, the shared default below is used so the page is
 * never blank.
 *
 * Admin edit flow: owner PUTs plain HTML to /api/settings/privacy-policy.
 * The public renderer sanitises with DOMPurify before injecting.
 */

export const PRIVACY_SETTINGS_KEY = 'privacy_policy_html';
export const PRIVACY_SETTINGS_UPDATED_KEY = 'privacy_policy_updated_at';

// Keep the default aligned with what we shipped in Phase 4's static
// privacy.html so first-load UX matches regardless of DB state.
export const DEFAULT_PRIVACY_POLICY_HTML = `<h1>개인정보 처리방침</h1>
<p class="privacy-sub">최종 개정 2026-11-21 · 본 방침은 GDPR(EU 일반 개인정보보호법) 및 대한민국 개인정보 보호법의 기본 원칙에 맞춰 작성되었습니다.</p>

<div class="privacy-note">
  BP미디어는 스카우트 네트워크의 자발적인 봉사로 운영되는 독립 미디어 아카이브입니다. 본 서비스는 최소한의 개인정보만 수집하며, 수집한 정보는 명시된 목적 외로는 사용하지 않습니다.
</div>

<h2>1. 처리자 정보 (Data Controller)</h2>
<ul>
  <li>서비스명: BP미디어 (bpmedia.net)</li>
  <li>운영 주체: 한국 스카우트 운동 자원봉사 네트워크</li>
  <li>문의: <a href="mailto:info@bpmedia.net">info@bpmedia.net</a></li>
  <li>소식·자료 제보: <a href="mailto:story@bpmedia.net">story@bpmedia.net</a></li>
</ul>

<h2>2. 수집하는 개인정보 항목 및 법적 근거 (Art. 6 GDPR)</h2>
<table>
  <thead>
    <tr><th>카테고리</th><th>수집 항목</th><th>목적</th><th>법적 근거</th><th>보관 기간</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>방문자</td>
      <td>IP 주소, 접속 국가·도시, User-Agent, 접속 시각, 열람 경로</td>
      <td>서비스 운영 통계, 보안 감사, 지역별 콘텐츠 품질 개선</td>
      <td>정당한 이익 (Art. 6(1)(f))</td>
      <td>90일 이후 IP 마지막 옥텟 마스킹, 12개월 이후 집계만 유지</td>
    </tr>
    <tr>
      <td>관리자·편집자 계정</td>
      <td>아이디, 표시 이름, 비밀번호 해시, 편집자 코드, 최근 로그인 시각</td>
      <td>사이트 운영, 권한 관리, 감사 추적</td>
      <td>계약 (Art. 6(1)(b)) · 정당한 이익</td>
      <td>계정 비활성 이후 30일, 삭제 요청 시 즉시 익명화</td>
    </tr>
    <tr>
      <td>로그·감사</td>
      <td>관리자 조작 로그, 로그인 성공/실패, AI 채점 호출 기록</td>
      <td>보안 사고 대응, 부정 사용 방지</td>
      <td>정당한 이익 · 법적 의무</td>
      <td>90일 이후 자동 삭제 또는 익명화</td>
    </tr>
    <tr>
      <td>쿠키</td>
      <td>세션 쿠키(<code>admin_token</code>, <code>admin_session</code>), 테마 선호 쿠키, 언어 선호 쿠키</td>
      <td>로그인 유지, UI 상태 보존</td>
      <td>서비스 제공에 꼭 필요한 기능 쿠키</td>
      <td>세션 쿠키는 24시간, 선호 쿠키는 1년</td>
    </tr>
    <tr>
      <td>소식·자료 제보·문의</td>
      <td>수신 메일의 발신 이메일·본문</td>
      <td>제보·문의 응대</td>
      <td>동의 (메일 작성 행위)</td>
      <td>응대 완료 후 12개월</td>
    </tr>
    <tr>
      <td>도감 댓글 작성</td>
      <td>이름, 소속연맹, 비밀번호 해시(PBKDF2-SHA256), 본문, IP 주소, User-Agent</td>
      <td>댓글 게시·승인·삭제, 스팸·악성 댓글 방지, 작성자 자가 삭제 기능 제공</td>
      <td>동의 (댓글 등록 행위)</td>
      <td>IP·User-Agent 90일 이후 자동 익명화, 그 외 정보는 댓글이 유지되는 동안 보관 (작성자가 비밀번호로 직접 삭제 가능)</td>
    </tr>
    <tr>
      <td>번역 요청</td>
      <td>요청 문서명·원문 링크·요청 내용, 이름·이메일(선택)</td>
      <td>번역 요청 접수와 처리 결과 안내</td>
      <td>동의 (연락처를 남기는 경우)</td>
      <td>이름·이메일은 요청 처리(완료·반려) 즉시 삭제, 요청 내용은 운영자가 삭제할 때까지. IP 주소는 저장하지 않음</td>
    </tr>
  </tbody>
</table>

<h2>3. 정보주체의 권리 (Arts. 15–22 GDPR)</h2>
<p>정보주체는 언제든 다음 권리를 행사할 수 있으며, 운영자는 합리적인 기간 내에 응답합니다.</p>
<ul>
  <li><strong>열람권 (Art. 15)</strong> — 본인에 대해 저장된 데이터 확인. 관리자 계정 보유자는 <code>내 계정</code> 메뉴에서 프로필 + 활동 로그를 바로 확인할 수 있습니다.</li>
  <li><strong>정정권 (Art. 16)</strong> — 부정확한 정보의 수정 요청.</li>
  <li><strong>삭제권 / 잊혀질 권리 (Art. 17)</strong> — 계정·로그의 삭제 요청. 감사 목적의 로그는 사용자 식별자가 <code>[deleted:&lt;id&gt;]</code> 형태로 익명화되어 보존됩니다.</li>
  <li><strong>처리 제한권 (Art. 18)</strong> — 정보의 사용 중지 요청.</li>
  <li><strong>데이터 이동권 (Art. 20)</strong> — 본인 데이터를 기계 판독 가능 JSON 형태로 내보내기. 관리자 UI에서 다운로드 가능.</li>
  <li><strong>거부권 (Art. 21)</strong> — 정당한 이익 기반 처리에 대한 반대.</li>
</ul>
<p>권리 행사 요청은 <a href="mailto:info@bpmedia.net">info@bpmedia.net</a>로 보내주세요.</p>

<h2>4. 제3자 제공 및 국외 이전 (Arts. 44–49)</h2>
<p>BP미디어는 원칙적으로 개인정보를 제3자에게 제공하지 않습니다. 다만 서비스 운영을 위해 다음 처리 수탁자의 인프라를 이용합니다.</p>
<ul>
  <li><strong>Cloudflare, Inc.</strong> (미국) — 호스팅, DNS, CDN, Workers(서버리스 실행 환경), D1 데이터베이스, R2 오브젝트 저장소. GDPR 적정성 결정 대체 수단으로 SCC(Standard Contractual Clauses)가 적용됩니다.</li>
  <li><strong>Cloudflare Turnstile</strong> — 로그인 페이지 봇 방지 CAPTCHA. 쿠키를 사용하지 않으며 개인 식별 정보를 수집하지 않습니다.</li>
</ul>

<h2>5. 보안 대책 (Art. 32)</h2>
<ul>
  <li>관리자 비밀번호는 PBKDF2-SHA256 (100,000 iterations, 16 byte salt)로 해시 저장. 평문 저장 없음.</li>
  <li>세션 토큰은 HMAC-SHA256 서명, HttpOnly + Secure + SameSite=Lax 쿠키로 전달.</li>
  <li>로그인 시도는 IP + 아이디 조합으로 15분 10회 제한.</li>
  <li>전 구간 TLS (Cloudflare), HSTS 활성화.</li>
  <li>운영자 권한은 메뉴·행동별 세분화된 매트릭스로 관리되어 최소 권한 원칙을 따릅니다.</li>
  <li>감사 로그에 모든 운영자 조작이 기록되며 90일 보관 후 삭제·익명화됩니다.</li>
</ul>

<h2>6. 아동 정보</h2>
<p>BP미디어는 14세 미만 아동의 개인정보를 의도적으로 수집하지 않습니다. 부주의로 수집된 정보가 있다면 즉시 삭제합니다.</p>

<h2>7. 변경 고지</h2>
<p>본 방침이 변경될 경우 개정일과 주요 변경 내용을 이 페이지와 사이트 푸터에서 공지합니다. 중대한 변경은 운영자 페이지의 버전 기록에도 남습니다.</p>

<h2>8. 연락</h2>
<p>개인정보 관련 문의 또는 권리 행사 요청은 <a href="mailto:info@bpmedia.net">info@bpmedia.net</a> 으로 연락해주세요. 감독기관(대한민국 개인정보보호위원회, EU 회원국 감독기관)에 불만을 제기할 권리도 있습니다.</p>`;

export const PRIVACY_POLICY_MAX_CHARS = 100_000;

export async function loadPrivacyPolicy(env) {
  if (!env || !env.DB) return { html: DEFAULT_PRIVACY_POLICY_HTML, updated_at: null, is_default: true };
  try {
    const [bodyRow, tsRow] = await Promise.all([
      env.DB.prepare(`SELECT value FROM settings WHERE key = ?`).bind(PRIVACY_SETTINGS_KEY).first(),
      env.DB.prepare(`SELECT value FROM settings WHERE key = ?`).bind(PRIVACY_SETTINGS_UPDATED_KEY).first(),
    ]);
    const stored = bodyRow && typeof bodyRow.value === 'string' ? bodyRow.value.trim() : '';
    if (stored) {
      return {
        html: stored,
        updated_at: (tsRow && tsRow.value) || null,
        is_default: false,
      };
    }
  } catch (_) { /* fall through */ }
  return { html: DEFAULT_PRIVACY_POLICY_HTML, updated_at: null, is_default: true };
}

export function normalizePrivacyHtml(raw) {
  if (raw == null) return '';
  const text = String(raw).replace(/\r\n?/g, '\n');
  if (text.length > PRIVACY_POLICY_MAX_CHARS) return text.slice(0, PRIVACY_POLICY_MAX_CHARS);
  return text;
}
