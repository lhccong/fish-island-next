import { createStore } from 'zustand/vanilla';

export const maxDraftMessageLength = 5000;

export function composeDraftMessage(text: string, imageUrl?: string) {
  return (imageUrl === undefined ? '' : `[img]${imageUrl}[/img]`) + text;
}

interface ChatDraftState {
  text: string;
  quote: { id: string; senderName: string } | null;
  feedback: { kind: 'info' | 'error'; text: string } | null;
}
export function createChatDraft(ownerId: string) {
  const store = createStore<ChatDraftState>(() => ({ text: '', quote: null, feedback: null }));
  let selection = { start: 0, end: 0 };
  const notify = (text: string, kind: 'info' | 'error' = 'info') =>
    store.setState({ feedback: { text, kind } });
  const setText = (text: string, caret = text.length) => {
    selection = { start: caret, end: caret };
    store.setState({ text, feedback: null });
  };
  return {
    ownerId,
    store,
    notify,
    selection: () => selection,
    select(start: number, end = start) {
      selection = { start, end };
    },
    setText,
    quote(id: string, senderName: string) {
      store.setState({ quote: { id, senderName }, feedback: null });
    },
    clearQuote() {
      store.setState({ quote: null, feedback: null });
    },
    mention(name: string) {
      const { text } = store.getState();
      const mention = `@${name.trim().replace(/\s+/g, ' ') || '岛友'} `;
      setText(text + (text && !/\s$/.test(text) ? ' ' : '') + mention);
    },
    repeat(content: string) {
      const { text } = store.getState();
      setText(text + (text && !text.endsWith('\n') ? '\n' : '') + content);
    },
  };
}
export type ChatDraft = ReturnType<typeof createChatDraft>;
