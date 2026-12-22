import { CircleError, type FishCirclePort } from '@/domain/fish-circle';
import type { SessionToken } from '@/domain/auth';
import { record, moment, comment, page, id, safeUrl, text, reminder } from './decode';
import { prepareCircleImage } from './upload-image';
import { encodeCircleMusic } from './music';
export function createFishCircleClient(
  baseUrl: string,
  token: () => SessionToken | null,
  onExpired: () => void,
): FishCirclePort {
  async function request(
    path: string,
    body: object | FormData | null,
    signal: AbortSignal,
  ): Promise<unknown> {
    const headers = new Headers();
    const credential = token();
    if (!credential) throw new CircleError('请先登录', true);
    headers.set(credential.name, credential.value);
    const form = body instanceof FormData;
    if (body && !form) headers.set('Content-Type', 'application/json');
    try {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/${path}`, {
        method: body ? 'POST' : 'GET',
        headers,
        credentials: 'include',
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
      });
      if (response.status === 401) throw new CircleError('登录已过期，请重新登录', true);
      if (!response.ok) throw new CircleError(`鱼小圈服务暂不可用（HTTP ${response.status}）`);
      const payload = record(await response.json());
      if (payload.code === 40100) throw new CircleError('登录已过期，请重新登录', true);
      if (payload.code !== 0)
        throw new CircleError(text(payload.message) || '操作失败，请稍后重试');
      return payload.data;
    } catch (error) {
      if (signal.aborted) throw error;
      if (error instanceof CircleError) {
        if (error.expired) onExpired();
        throw error;
      }
      throw new CircleError('连接鱼小圈失败，请检查网络后重试');
    }
  }
  function confirmed(v: unknown): boolean {
    if (v !== true) throw new CircleError('服务器未确认操作成功');
    return true;
  }
  async function listMoments(path: string, current: number, userId: string, signal: AbortSignal) {
    return page(
      await request(path, { current, pageSize: 10, ...(userId ? { userId } : {}) }, signal),
      moment,
    );
  }
  return {
    async unreadReminderCount(signal) {
      const raw = await request('event_remind/my/unread/count', null, signal);
      const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
        throw new CircleError('未读消息数量异常');
      return value;
    },
    async allReminderAction(action, signal) {
      return confirmed(
        await request(
          `event_remind/${action === 'read' ? 'batch/set/read' : 'all/delete'}`,
          {},
          signal,
        ),
      );
    },
    async reminders(current, signal) {
      return page(
        await request(
          'event_remind/my/list/page',
          {
            current,
            pageSize: 10,
            sortField: 'createTime',
            sortOrder: 'descend',
          },
          signal,
        ),
        reminder,
      );
    },
    async reminderAction(action, ids, signal) {
      return confirmed(
        await request(
          `event_remind/batch/${action === 'read' ? 'read' : 'delete'}`,
          { ids },
          signal,
        ),
      );
    },
    async detail(momentId, signal) {
      return moment(
        await request(`moments/detail?id=${encodeURIComponent(momentId)}`, null, signal),
      );
    },
    async profile(userId, signal) {
      const user = record(
        await request(`user/get/vo?id=${encodeURIComponent(userId)}`, null, signal),
      );
      return {
        name: text(user.userName),
        avatar: safeUrl(user.userAvatar),
        cover: safeUrl(user.momentsBgUrl),
      };
    },
    list: (current, userId, signal) => listMoments('moments/list', current, userId, signal),
    rightPins: (current, userId, signal) =>
      listMoments('moments/right/list', current, userId, signal),
    async setPin(momentId, target, enabled, signal) {
      return confirmed(await request('moments/top', { momentId, [target]: enabled }, signal));
    },
    async save(draft, original, signal) {
      const result = await request(
        `moments/${original ? 'update' : 'publish'}`,
        {
          content: draft.content.trim(),
          location: draft.location.trim(),
          mediaJson: draft.music
            ? [...draft.media, { type: 'music', url: encodeCircleMusic(draft.music) }]
            : draft.media,
          ...(original ? { id: original.id } : { visibility: 0 }),
        },
        signal,
      );
      if (original) return confirmed(result);
      id(result);
      return true;
    },
    async like(momentId, signal) {
      const result = await request('moments/like', { momentId }, signal);
      if (typeof result !== 'boolean') throw new CircleError('点赞状态异常');
      return result;
    },
    async action(action, momentId, value, signal) {
      const result = await request(
        `moments/${action}`,
        action === 'delete' ? { id: momentId } : { momentId, points: value },
        signal,
      );
      confirmed(result);
      return '操作成功';
    },
    async isPermanentVip(signal) {
      const result = await request('user/vip/check/permanent', null, signal);
      if (typeof result !== 'boolean') throw new CircleError('会员状态查询失败');
      return result;
    },
    async prepareLottery(momentId, { minSponsorAmount, ...conditions }, signal) {
      const { poolId, count } = record(
        await request(
          'moments/lottery/prepare',
          {
            momentId,
            ...conditions,
            sponsor: minSponsorAmount !== null,
            minSponsorAmount: minSponsorAmount ?? undefined,
          },
          signal,
        ),
      );
      if (count === 0) return null;
      if (
        typeof count !== 'number' ||
        !Number.isSafeInteger(count) ||
        count < 1 ||
        typeof poolId !== 'string' ||
        !poolId.trim()
      )
        throw new CircleError('编号生成失败，请重试');
      return { poolId, count };
    },
    async drawLottery(momentId, pool, numbers, signal) {
      const { winners, participants, publishedComments } = record(
        await request('moments/lottery/start', { momentId, poolId: pool.poolId, numbers }, signal),
      );
      const invalid = new CircleError('抽奖结果异常，请查看评论区');
      if (!Array.isArray(winners) || !winners.length || winners.length !== numbers.length)
        throw invalid;
      if (
        typeof publishedComments !== 'number' ||
        !Number.isInteger(publishedComments) ||
        publishedComments < 1 ||
        publishedComments > winners.length
      )
        throw invalid;
      if (!Array.isArray(participants) || participants.length !== pool.count) throw invalid;
      const roster = participants.map((value: unknown, index) => {
        const { number, userName, userAvatar } = record(value);
        if (number !== index + 1 || typeof number !== 'number') throw invalid;
        return { number, name: text(userName).trim() || '已注销岛友', avatar: safeUrl(userAvatar) };
      });
      return {
        participants: roster,
        publishedComments,
        winners: winners.map((value: unknown, index) => {
          const { number, userName } = record(value);
          if (typeof number !== 'number' || number !== numbers[index]) throw invalid;
          const participant = roster[number - 1];
          if (!participant || participant.name !== text(userName).trim()) throw invalid;
          return participant;
        }),
      };
    },
    async comments(momentId, current, signal) {
      return page(
        await request('moments/comment/list', { momentId, current, pageSize: 10 }, signal),
        comment,
      );
    },
    async setCommentLiked(commentId, liked, signal) {
      return confirmed(await request('moments/comment/like', { commentId, liked }, signal));
    },
    async comment(momentId, content, parent, images, signal) {
      id(
        await request(
          'moments/comment/add',
          {
            momentId,
            content: content + images.map((image) => `[img:${image.url}]`).join(''),
            ...(parent ? { parentId: parent.id, replyUserId: parent.userId } : {}),
          },
          signal,
        ),
      );
      return true;
    },
    async commentAction(action, commentId, top, signal) {
      return confirmed(
        await request(
          `moments/comment/${action}`,
          action === 'delete' ? { id: commentId } : { commentId, top },
          signal,
        ),
      );
    },
    async upload(file, signal) {
      const image = await prepareCircleImage(file, signal);
      const body = new FormData();
      body.append('file', image);
      const url = safeUrl(await request('file/minio/upload?biz=user_post', body, signal));
      if (!url) throw new CircleError('上传服务未返回有效图片地址');
      return { type: 'image', url };
    },
    async following(userId, toggle, signal) {
      const value = await request(
        `follow/${toggle ? 'toggle' : 'is-following'}?followUserId=${encodeURIComponent(userId)}`,
        null,
        signal,
      );
      if (typeof value !== 'boolean') throw new CircleError('关注状态异常');
      return value;
    },
  };
}
