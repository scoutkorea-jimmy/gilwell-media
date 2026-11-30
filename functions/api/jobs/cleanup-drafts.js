import { queryRust } from '../../_shared/rust-server.js';
import { rejectUnauthorizedJob } from '../../_shared/job-auth.js';

/**
 * Gilwell Media · /api/jobs/cleanup-drafts
 *
 * D1 `drafts` 테이블의 14일 TTL을 강제 정리하는 백그라운드 작업.
 * 평소엔 GET /api/admin/drafts 호출 시점에 lazy 정리되지만, 운영자가 admin
 * 콘솔을 며칠간 열지 않으면 row가 누적된다. publish-due cron worker(5분 간격)가
 * 같이 호출해서 daily-equivalent로 강제 청소한다.
 *
 * 권한: JOB_SECRET 이 설정되면 X-Job-Secret 헤더가 일치해야 한다(_shared/job-auth.js).
 */

const TTL_DAYS = 14;

export async function onRequestGet({ env, request }) {
  return rejectUnauthorizedJob(request, env) || handleCleanup(env);
}

export async function onRequestPost({ env, request }) {
  return rejectUnauthorizedJob(request, env) || handleCleanup(env);
}

async function handleCleanup(env) {
  try {
    const response = await queryRust({env, request:{url:'https://internal.invalid/'}}, 'draft-operation', {operation:'cleanup'});
    if (!response.ok) throw new Error('Rust draft cleanup failed');
    const { deleted } = await response.json();

    await queryRust({env, request:{url:'https://internal.invalid/'}}, 'job-heartbeat', {job:'drafts', timestamp:new Date().toISOString()}).catch(() => {});

    return json({ success: true, deleted_count: deleted, ttl_days: TTL_DAYS });
  } catch (err) {
    console.error('cleanup-drafts error:', err);
    return json({ error: 'drafts 정리 작업에 실패했습니다.' }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
