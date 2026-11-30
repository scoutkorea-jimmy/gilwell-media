import test from 'node:test';
import assert from 'node:assert/strict';
import { rejectUnauthorizedJob } from '../functions/_shared/job-auth.js';

const req = (h = {}) => new Request('https://bpmedia.net/api/jobs/publish-due', { headers: h });

test('job secret: open when unset, 401 on missing/wrong header, pass on match', () => {
  assert.equal(rejectUnauthorizedJob(req(), {}), null);
  assert.equal(rejectUnauthorizedJob(req(), { JOB_SECRET: 's3cret-value' }).status, 401);
  assert.equal(rejectUnauthorizedJob(req({ 'X-Job-Secret': 'wrong' }), { JOB_SECRET: 's3cret-value' }).status, 401);
  assert.equal(rejectUnauthorizedJob(req({ 'X-Job-Secret': 's3cret-value' }), { JOB_SECRET: 's3cret-value' }), null);
});
