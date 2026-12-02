import type { ForumMapMarker, ForumPost } from '@/domain/forum';

export interface ForumMarkerGroup {
  marker: ForumMapMarker;
  posts: ForumPost[];
}

export function groupForumPostMarkers(
  posts: readonly ForumPost[],
  regionCode: string,
  removed: readonly string[],
): ForumMarkerGroup[] {
  const groups = new Map<string, ForumMarkerGroup>();
  for (const post of posts) {
    if (!post.coordinates || post.regionCode !== regionCode || removed.includes(post.id)) continue;
    const key = `${post.coordinates.latitude},${post.coordinates.longitude}`;
    const group = groups.get(key);
    if (group) group.posts.push(post);
    else
      groups.set(key, {
        marker: {
          id: `post:${key}`,
          label: '',
          accessibleLabel: `预览帖子：${post.title || '无标题帖子'}`,
          ...post.coordinates,
        },
        posts: [post],
      });
  }
  return [...groups.values()].map((group) => {
    const count = group.posts.length;
    if (count === 1) return group;
    return {
      marker: {
        ...group.marker,
        label: String(count),
        accessibleLabel: `查看同一位置的 ${count} 篇帖子`,
      },
      posts: group.posts,
    };
  });
}
