import assert from 'node:assert/strict';
import test from 'node:test';
import { matchRoute } from '../hooks/useRouteMatch';

test('a path matches its pattern and captures the params', () => {
  const rows: [string, string, Record<string, string>][] = [
    ['/privacy', '/privacy', {}],
    ['/privacy', '/privacy/', {}],
    ['/video/:videoId', '/video/abc123', { videoId: 'abc123' }],
    ['/admin/:view', '/admin/manage-users', { view: 'manage-users' }],
    ['/admin/*', '/admin', { '*': '' }],
    ['/admin/*', '/admin/manage-users', { '*': 'manage-users' }],
    ['/admin/*', '/admin/manage/users/rui', { '*': 'manage/users/rui' }],
  ];
  for (const [pattern, path, params] of rows) {
    assert.deepEqual(matchRoute(pattern, path), { params }, `${pattern} against ${path}`);
  }
});

test('a path that is not the route does not match', () => {
  const rows: [string, string][] = [
    ['/privacy', '/terms'],
    ['/privacy', '/'],
    ['/video/:videoId', '/video'],
    ['/video/:videoId', '/video/abc123/edit'],
    ['/admin/*', '/video/abc123'],
  ];
  for (const [pattern, path] of rows) {
    assert.equal(matchRoute(pattern, path), null, `${pattern} against ${path}`);
  }
});
