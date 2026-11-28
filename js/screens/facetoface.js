// PLACEHOLDER (lane S4 fills it): face to face mode for two people at one device, #/facetoface. Target: target-facetoface-*.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Face to face', tab: 'interpret' };

export function render(ctx) {
  return shell(ctx, { tab: 'interpret', title: 'Face to face', back: '#/interpret', body: placeholder('Face to face', 'S4') });
}
