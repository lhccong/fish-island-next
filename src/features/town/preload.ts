import { kinds, people } from '@/domain/town';
const art = ['coast', 'trees', 'visitor', 'cat', ...kinds, ...people.map((_, id) => 'person' + id)];
export async function preload() {
  await Promise.all(
    art.map((name) => {
      const img = new Image();
      img.src = '/assets/town/' + name + '.png';
      return img.decode();
    }),
  );
}
