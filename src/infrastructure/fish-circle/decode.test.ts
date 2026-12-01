import { expect, it } from 'vitest';
import { reminder } from './decode';

it('keeps the challenger nickname as plain text in tournament notifications', () => {
  const sourceContent = '「[img:https://example.com/avatar.png]」向你发起了武道大会挑战。';
  expect(
    reminder({
      id: '1',
      state: 0,
      action: 'tournament_challenge',
      sourceType: 0,
      sourceContent,
    }),
  ).toMatchObject({ content: sourceContent, image: '', momentId: '', read: false });
});
