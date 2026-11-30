import { encodeMusicMessage, parseMusicMessage } from '@/domain/chat';
import type { CircleSong } from '@/domain/fish-circle';

function trackUrl(song: CircleSong): string {
  return song.source === 'netease'
    ? 'https://music.163.com/song?id=' + song.id
    : 'https://y.qq.com/n/ryqq/songDetail/' + song.id;
}

export function encodeCircleMusic(song: CircleSong): string {
  return trackUrl(song) + '#' + encodeMusicMessage(song);
}

export function decodeCircleMusic(value: unknown): CircleSong | undefined {
  if (typeof value !== 'string' || value.length > 5500) return;
  const fragment = value.indexOf('#');
  if (fragment < 0) return;
  const song = parseMusicMessage(value.slice(fragment + 1));
  if (song && trackUrl(song) === value.slice(0, fragment)) return song;
}
