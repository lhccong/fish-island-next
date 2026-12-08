import type { Table } from 'dexie';
import {
  defaultReaderSettings,
  summarizeReaderBook,
  type Chapter,
  type ReaderRepository,
} from '@/domain/reader';
import { decodeBook, decodeSettings, record } from './decode';

interface StoredText {
  id: string;
  chapters: Chapter[];
}

export function createReaderRepository(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
): ReaderRepository {
  let texts: Promise<Table<StoredText, string>> | undefined;
  const getTexts = () => {
    texts ??= import('dexie').then(({ default: Dexie }) => {
      const database = new Dexie('fish-island-reader');
      database.version(1).stores({ texts: 'id' });
      return database.table<StoredText, string>('texts');
    });
    return texts;
  };
  return {
    load() {
      const saved = storage.getItem('fish-island:reader:v1');
      if (saved) {
        const data = record(JSON.parse(saved));
        if (!Array.isArray(data.books)) throw new Error('书架数据损坏，原始数据已保留');
        return {
          books: data.books.map((book) => decodeBook(book)),
          settings: decodeSettings(data.settings),
        };
      }
      const oldBooks: unknown = JSON.parse(storage.getItem('fish-reader-books') || '[]');
      if (!Array.isArray(oldBooks)) throw new Error('旧书架格式错误，原始数据已保留');
      const rawSettings = record(JSON.parse(storage.getItem('fish-reader-settings') || '{}'));
      rawSettings.customThemes = JSON.parse(storage.getItem('fish-reader-user-themes') || '[]');
      const settings = decodeSettings(rawSettings);
      settings.floating = storage.getItem('fish-reader-floating-mode') !== 'false';
      settings.study = storage.getItem('fish-reader-study-mode') === 'true';
      settings.clickThrough = storage.getItem('fish-reader-click-through') !== 'false';
      return {
        books: oldBooks.map((book) => decodeBook(book)),
        settings: { ...defaultReaderSettings, ...settings },
      };
    },
    save(library) {
      storage.setItem(
        'fish-island:reader:v1',
        JSON.stringify({ ...library, books: library.books.map(summarizeReaderBook) }),
      );
    },
    async saveText(id, chapters) {
      await (await getTexts()).put({ id, chapters });
    },
    async readText(id) {
      const text = await (await getTexts()).get(id);
      if (!text) throw new Error('找不到本地正文，请重新导入原文件。');
      return text.chapters;
    },
    async deleteText(id) {
      await (await getTexts()).delete(id);
    },
  };
}
