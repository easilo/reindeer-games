import { expect, it } from 'vitest';
import { crown, gift, grinch, samples, santa } from './art';
import cardBack from '../assets/card-back.svg?raw';

const cards = [santa, grinch, gift];
const all = [crown, ...cards, ...samples];

it('produces self-contained SVGs with the intended framing', () => {
  for (const svg of all) {
    expect(svg).toMatch(/^<svg\s[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*>[\s\S]+<\/svg>$/);
    expect(svg).not.toMatch(/\bid\s*=|url\s*\(|\bhref\s*=/i);
  }
  expect(crown).toContain('viewBox="0 0 64 44"');
  for (const svg of [...cards, ...samples]) {
    expect(svg).toContain('viewBox="0 0 100 133"');
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
  }
});

it('keeps the shared 3:4 card back self-contained with only local paint and shape references', () => {
  expect(cardBack).toContain('viewBox="0 0 150 200"');
  const ids = new Set(Array.from(cardBack.matchAll(/id="([^"]+)"/g), m => '#' + m[1]));
  for (const [, ref] of cardBack.matchAll(/(?:href="|url\()([^")]+)/g)) {
    expect(ids.has(ref)).toBe(true);
  }
});

it('distinguishes collectibles by both label and vector shapes', () => {
  ['SANTA', 'GRINCH', 'PRESENT'].forEach((label, index) => {
    expect(cards[index]).toContain('>' + label + '</text>');
  });
  const shapes = cards.map(svg => svg.match(/<path d="[^"]+"/g)?.join(''));
  expect(new Set(shapes).size).toBe(3);
});

it('retains 18 unique sample portraits', () => {
  expect(samples).toHaveLength(18);
  expect(new Set(samples).size).toBe(18);
});
