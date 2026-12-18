import { createStore } from 'zustand/vanilla';
import {
  AuthError,
  type AuthPort,
  type AuthUser,
  type LoginCredentials,
  type SessionToken,
  type SessionVault,
  type ProfileUpdate,
  type AvatarFrame,
  type Birthday,
} from '@/domain/auth';
import { createInvitationController } from './invitation-controller';

type Session =
  | { status: 'checking' }
  | { status: 'anonymous'; expired?: true }
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'error'; message: string };
interface AuthState {
  emailCodeRetryAt: number;
  emailCodeTarget: string;
  notice: string | null;
  session: Session;
  pending: 'login' | 'logout' | 'profile' | null;
}
export function createAuthController(service: AuthPort, vault: SessionVault) {
  const store = createStore<AuthState>(() => ({
    emailCodeRetryAt: 0,
    emailCodeTarget: '',
    session: { status: 'checking' },
    pending: null,
    notice: null,
  }));
  const invitation = createInvitationController((signal) =>
    withCredential((token) => service.invitation(token, signal)),
  );
  let epoch = 0;
  let credential: SessionToken | null = null;
  let request: AbortController | null = null;
  let restoreTask: Promise<void> | null = null;

  function expire(token: SessionToken) {
    let notice = null;
    try {
      const saved = vault.read();
      if (saved && (saved.name !== token.name || saved.value !== token.value)) {
        // 另一标签页已换账号，旧响应不能清掉新凭证。
        void restore(true);
        return;
      }
      if (saved) vault.clear();
    } catch {
      notice = '无法清除过期登录信息，请检查浏览器存储权限';
    }
    ++epoch;
    request?.abort();
    restoreTask = null;
    invitation.reset();
    credential = null;
    store.setState({
      session: { status: 'anonymous', expired: true },
      pending: null,
      emailCodeRetryAt: 0,
      emailCodeTarget: '',
      notice,
    });
  }

  function restore(force = false): Promise<void> {
    if (restoreTask && !force) return restoreTask;
    const version = ++epoch;
    invitation.reset();
    request?.abort();
    const controller = new AbortController();
    request = controller;
    store.setState({ session: { status: 'checking' }, pending: null });
    const task = Promise.resolve().then(async () => {
      if (version !== epoch) return;
      let token: SessionToken | null = null;
      try {
        token = vault.read();
        if (!token) {
          credential = null;
          if (version === epoch) store.setState({ session: { status: 'anonymous' } });
          return;
        }
        const user = await service.current(token, controller.signal);
        if (version !== epoch) return;
        credential = token;
        store.setState({ session: { status: 'authenticated', user } });
      } catch (error) {
        if (version !== epoch) return;
        if (token && error instanceof AuthError && error.kind === 'unauthorized') expire(token);
        else
          store.setState({
            session: {
              status: 'error',
              message:
                error instanceof AuthError
                  ? error.message
                  : '无法读取登录信息，请检查浏览器存储权限后重试',
            },
          });
      }
    });
    restoreTask = task;
    void task.finally(() => {
      if (restoreTask === task) restoreTask = null;
    });
    return task;
  }

  async function login(values: LoginCredentials, remember: boolean): Promise<boolean> {
    if (store.getState().pending) return false;
    const version = ++epoch;
    invitation.reset();
    request?.abort();
    restoreTask = null;
    const controller = new AbortController();
    request = controller;
    store.setState({ pending: 'login' });
    try {
      const result = await service.login(values, controller.signal);
      if (version !== epoch) return false;
      try {
        vault.write(result.token, remember);
      } catch {
        throw new Error('无法保存登录信息，请检查浏览器存储权限');
      }
      credential = result.token;
      store.setState({ session: { status: 'authenticated', user: result.user }, notice: null });
      return true;
    } catch (error) {
      if (version !== epoch) return false;
      throw error;
    } finally {
      if (version === epoch) store.setState({ pending: null });
    }
  }

  async function logout(): Promise<boolean> {
    if (store.getState().pending) return false;
    const version = ++epoch;
    invitation.reset();
    request?.abort();
    restoreTask = null;
    const token = credential;
    try {
      vault.clear();
    } catch {
      throw new Error('无法清除登录信息，请检查浏览器存储权限');
    }
    credential = null;
    store.setState({
      session: { status: 'anonymous' },
      pending: 'logout',
      emailCodeRetryAt: 0,
      emailCodeTarget: '',
    });
    const controller = new AbortController();
    request = controller;
    try {
      if (token) await service.logout(token, controller.signal);
      return true;
    } catch (error) {
      return error instanceof AuthError && error.kind === 'unauthorized';
    } finally {
      if (version === epoch) store.setState({ pending: null });
    }
  }

  async function mutateProfile(
    change: (token: SessionToken, signal: AbortSignal) => Promise<void>,
    patch: Partial<AuthUser>,
  ): Promise<boolean> {
    const session = store.getState().session;
    if (store.getState().pending || session.status !== 'authenticated' || !credential) return false;
    const version = epoch;
    const controller = new AbortController();
    request = controller;
    store.setState({ pending: 'profile' });
    try {
      await change(credential, controller.signal);
      if (version !== epoch) return false;
      store.setState({
        session: {
          status: 'authenticated',
          user: { ...session.user, ...patch },
        },
      });
      try {
        const user = await service.current(credential, controller.signal);
        if (version === epoch) store.setState({ session: { status: 'authenticated', user } });
      } catch (error) {
        if (error instanceof AuthError && error.kind === 'unauthorized') throw error;
        if (version === epoch)
          store.setState({ notice: '资料已保存，但重新读取失败，请稍后重新打开页面确认。' });
      }
      return version === epoch;
    } catch (error) {
      if (version !== epoch) return false;
      if (error instanceof AuthError && error.kind === 'unauthorized') expire(credential);
      throw error;
    } finally {
      if (version === epoch) store.setState({ pending: null });
    }
  }

  function updateProfile(values: ProfileUpdate) {
    const session = store.getState().session;
    return mutateProfile((token, signal) => service.updateProfile(values, token, signal), {
      ...values,
      avatarUrl: values.avatarUrl || null,
      ...(session.status === 'authenticated' && session.user.name !== values.name
        ? { nextRenameAt: undefined }
        : {}),
    });
  }

  async function withCredential<T>(action: (token: SessionToken) => Promise<T>): Promise<T> {
    const token = credential;
    if (!token) throw new AuthError('unauthorized', '请先登录');
    const version = epoch;
    try {
      const result = await action(token);
      if (version !== epoch) throw new AuthError('unauthorized', '账号已改变，请重新打开资料');
      return result;
    } catch (error) {
      if (version === epoch && error instanceof AuthError && error.kind === 'unauthorized')
        expire(token);
      throw error;
    }
  }

  return {
    acknowledgeExpiry() {
      const { session } = store.getState();
      if (session.status === 'anonymous' && session.expired)
        store.setState({ session: { status: 'anonymous' } });
    },
    register: service.register,
    birthday: (signal: AbortSignal) => withCredential((token) => service.birthday(token, signal)),
    registerBirthday: (birthday: Birthday, signal: AbortSignal) =>
      withCredential((token) => service.registerBirthday(birthday, token, signal)),
    invitationStore: invitation.store,
    loadInvitation: async () => {
      if (store.getState().session.status === 'authenticated') await invitation.load();
    },
    sendRegistrationCode: service.sendRegistrationCode,
    refreshUser: async (signal: AbortSignal) => {
      const version = epoch;
      const user = await withCredential((token) => service.current(token, signal));
      if (version === epoch && !signal.aborted)
        store.setState({ session: { status: 'authenticated', user } });
    },
    avatarFrames: (page: number, signal: AbortSignal) =>
      withCredential((token) => service.avatarFrames(page, token, signal)),
    exchangeAvatarFrame: (frame: AvatarFrame) => {
      const session = store.getState().session;
      if (session.status !== 'authenticated') return Promise.resolve(false);
      const available = (session.user.points ?? 0) - (session.user.usedPoints ?? 0);
      if (available < frame.points) return Promise.reject(new Error('可用积分不足'));
      return mutateProfile(
        (token, signal) => service.exchangeAvatarFrame(frame.id, token, signal),
        {
          usedPoints: (session.user.usedPoints ?? 0) + frame.points,
        },
      );
    },
    setAvatarFrame: (frame: AvatarFrame) =>
      mutateProfile((token, signal) => service.setAvatarFrame(frame.id, token, signal), {
        avatarFrameUrl: frame.url,
      }),
    titles: (signal: AbortSignal) => withCredential((token) => service.titles(token, signal)),
    membership: (signal: AbortSignal) =>
      withCredential((token) => service.membership(token, signal)),
    sendEmailCode: async (email: string, signal: AbortSignal) => {
      if (store.getState().emailCodeRetryAt > Date.now())
        throw new AuthError('rejected', '请稍后再获取验证码');
      await withCredential((token) => service.sendEmailCode(email, token, signal));
      store.setState({ emailCodeRetryAt: Date.now() + 60_000, emailCodeTarget: email });
    },
    bindEmail: (email: string, code: string) =>
      mutateProfile((token, signal) => service.bindEmail(email, code, token, signal), { email }),
    setTitle: (titleId: string) =>
      mutateProfile((token, signal) => service.setTitle(titleId, token, signal), { titleId }),
    updateProfile,
    uploadProfileImage: (file: File, signal: AbortSignal) =>
      withCredential((token) => service.uploadProfileImage(file, token, signal)),
    notify: (notice: string | null) => store.setState({ notice }),
    store,
    restore,
    login,
    logout,
    subscribe: (listener: () => void) => vault.subscribe(listener),
  };
}

export type AuthController = ReturnType<typeof createAuthController>;
