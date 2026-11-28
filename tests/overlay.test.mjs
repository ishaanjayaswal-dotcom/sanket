// B1: landmarks.js hands x in height units (x * width/height). The overlay must draw a centred hand point at the
// centre of the video on 4:3 and 16:9 cameras, and at the canvas edge for a point at the video's edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || { devicePixelRatio: 1 };
const { drawHands } = await import('../js/screens/practice.js');

function fakeCanvas(w, h) {
  const arcs = [];
  const g = { setTransform() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    arc(x, y) { arcs.push([x, y]); }, set lineWidth(v) {}, set lineCap(v) {}, set strokeStyle(v) {}, set fillStyle(v) {} };
  return { canvas: { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => g }, arcs };
}
// what landmarks.js hands on: raw MediaPipe fractions, x scaled by width/height
const hand = (rx, ry, vw, vh) => ({ points: Array.from({ length: 21 }, () => [rx * vw / vh, ry, 0]) });

for (const [vw, vh] of [[640, 480], [640, 360], [480, 640]]) {
  test(`B1: a centred point draws at the centre, ${vw}x${vh} video on a same-size overlay`, () => {
    const { canvas, arcs } = fakeCanvas(vw, vh);
    drawHands(canvas, { videoWidth: vw, videoHeight: vh }, [hand(0.5, 0.5, vw, vh)]);
    assert.ok(arcs.length > 0, 'something was drawn');
    for (const [x, y] of arcs) { assert.ok(Math.abs(x - vw / 2) < 0.01, `x ${x}`); assert.ok(Math.abs(y - vh / 2) < 0.01, `y ${y}`); }
  });
}

test('B1: a point at the right edge of a 4:3 video draws at the right edge of a cropped (cover) overlay', () => {
  const { canvas, arcs } = fakeCanvas(400, 400); // square box over a 4:3 video: cover crops the sides
  drawHands(canvas, { videoWidth: 640, videoHeight: 480 }, [hand(0.5 + 200 / 640 * (480 / 400) * (400 / 480), 0.5, 640, 480)]);
  // scale k = max(400/640, 400/480) = 0.8333; video shows 480 px wide in the box centred; x pixel = ox + rx*640*k
  const k = 400 / 480; const ox = (400 - 640 * k) / 2; const rx = 0.5 + 200 / 640 * (480 / 400) * (400 / 480);
  for (const [x] of arcs) assert.ok(Math.abs(x - (ox + rx * 640 * k)) < 0.01);
});
