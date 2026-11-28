// MediaPipe's usage-statistics POST must never reach the network; every other request passes through untouched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardFetch } from '../js/engine/landmarks.js';

test('the MediaPipe log address is answered locally, other requests go through', async () => {
  const seen = [];
  const win = { fetch: async (input) => { seen.push(String(input)); return new Response('real', { status: 200 }); } };
  guardFetch(win);
  const blocked = await win.fetch('https://odml.pa.googleapis.com/v1/log', { method: 'POST', body: 'x' });
  assert.equal(blocked.status, 204);
  const blockedReq = await win.fetch(new Request('https://odml.pa.googleapis.com/v1/log', { method: 'POST' }));
  assert.equal(blockedReq.status, 204);
  const ok = await win.fetch('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs');
  assert.equal(ok.status, 200);
  const rel = await win.fetch('js/data/signs.json');
  assert.equal(rel.status, 200);
  assert.deepEqual(seen, ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs', 'js/data/signs.json']);
});
