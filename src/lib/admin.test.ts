// node --experimental-strip-types src/lib/admin.test.ts
import assert from 'node:assert/strict';
import { allowed, isStaff } from './admin.ts';

assert.ok(allowed('admin', '/admin/'));
assert.ok(allowed('admin', '/api/admin/live'));
assert.ok(allowed('moderator', '/admin/users/'));
assert.ok(allowed('moderator', '/api/admin/ban-ip'));
assert.ok(allowed('moderator', '/admin/comments/'));
assert.ok(!allowed('moderator', '/admin/content/'), 'no content editing for moderators');
assert.ok(!allowed('moderator', '/api/admin/content'));
assert.ok(!allowed('moderator', '/admin/'), 'no metrics for moderators');
assert.ok(!allowed('moderator', '/admin/visits/'));
assert.ok(!allowed('moderator', '/api/admin/live'));
assert.ok(!allowed('user', '/admin/users/'));
assert.ok(!allowed(null, '/admin/users/'));
assert.ok(isStaff('moderator') && isStaff('admin') && !isStaff('user') && !isStaff(undefined));
console.log('admin ok');
