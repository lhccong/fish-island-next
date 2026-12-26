import type { SessionToken } from '@/domain/auth';

export const giftActionTicketHeader = 'X-Gift-Action-Ticket';

export async function prepareGiftAction(
  getSession: () => SessionToken | null,
  signal: AbortSignal,
  issueTicket: (credential: SessionToken | null) => Promise<unknown>,
) {
  const credential = getSession();
  async function issue() {
    const ticket = await issueTicket(credential);
    signal.throwIfAborted();
    const current = getSession();
    if (current?.name !== credential?.name || current?.value !== credential?.value) {
      throw new Error('登录状态已变化，请重新操作');
    }
    if (!credential || typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(ticket)) {
      throw new Error('无法获取操作凭证，请重试');
    }
    return { [credential.name]: credential.value, [giftActionTicketHeader]: ticket };
  }
  return { credential, headers: await issue(), renewHeaders: issue };
}
