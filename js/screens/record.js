// PLACEHOLDER (lane S3 fills it): record your own sign and compare it with the clip, #/record/<signId>. Target: target-record-*.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Record yourself', tab: 'learn' };

export function render(ctx) {
  return shell(ctx, { tab: 'learn', title: 'Record yourself', back: '#/', narrow: true, body: placeholder('Recording', 'S3') });
}
