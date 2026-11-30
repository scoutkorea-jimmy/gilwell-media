import { safeCompare } from './auth.js';

/**
 * /api/jobs/* 공유 비밀 검사. 크론 워커가 X-Job-Secret 헤더로 JOB_SECRET 을 보낸다.
 * 통과하면 null, 아니면 401 응답을 돌려준다.
 */
export function rejectUnauthorizedJob(request, env) {
  const secret = env && env.JOB_SECRET;
  // ponytail: JOB_SECRET 미설정이면 기존처럼 열어 둔다 — Pages·워커 양쪽에 비밀을 넣기 전
  // 배포해도 크론이 멈추지 않게. 양쪽 설정이 끝나면 자동으로 닫힌다.
  if (!secret) return null;
  const given = (request && request.headers && request.headers.get('X-Job-Secret')) || '';
  if (safeCompare(given, secret)) return null;
  return new Response(JSON.stringify({ error: 'unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
