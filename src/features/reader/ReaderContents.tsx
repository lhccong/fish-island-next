import { useLayoutEffect, useRef, useState } from 'react';
import type { Book } from '@/domain/reader';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Button } from '@/shared/ui/Button';
import type { ReaderController } from './controller';
import { plainText } from './plain-text';
import styles from './Reader.module.css';
export function ReaderContents({
  controller,
  book,
  onJump,
  onClose,
}: {
  controller: ReaderController;
  book: Book;
  onJump: (index: number) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [searchContent, setSearchContent] = useState(false);
  const [reverse, setReverse] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`《${book.title}》目录`}
      dismissLabel="关闭章节目录"
      description="搜索目录或已缓存正文；未下载章节不参与正文搜索。"
      className={styles.wideDialog ?? ''}
    >
      <input
        aria-label="筛选章节"
        placeholder="输入章节名或已缓存正文关键词"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className={styles.actions}>
        <Button
          variant="secondary"
          aria-pressed={searchContent}
          onClick={() => setSearchContent(!searchContent)}
        >
          {searchContent ? '搜索已缓存正文' : '搜索章节名'}
        </Button>
        <Button variant="secondary" onClick={() => setReverse(!reverse)}>
          {reverse ? '正序' : '倒序'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            void controller.getState().refresh();
            onClose();
          }}
        >
          刷新目录
        </Button>
      </div>
      <ChapterList
        book={book}
        keyword={query.toLowerCase()}
        searchContent={searchContent}
        reverse={reverse}
        onJump={(index) => {
          onJump(index);
          onClose();
        }}
      />
    </Dialog>
  );
}

function ChapterList({
  book,
  keyword,
  searchContent,
  reverse,
  onJump,
}: {
  book: Book;
  keyword: string;
  searchContent: boolean;
  reverse: boolean;
  onJump: (index: number) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  const filtered = book.chapters.filter((chapter) => {
    if (chapter.title.toLowerCase().includes(keyword)) return true;
    if (!searchContent || !chapter.content) return false;
    const content = book.source === 'local' ? chapter.content : plainText(chapter.content);
    return content.toLowerCase().includes(keyword);
  });
  const chapters = reverse ? filtered.reverse() : filtered;

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const current = currentRef.current;
    if (!viewport) return;
    // 书架可能先提供当前章摘要，完整目录到达后再按实际行高定位。
    viewport.scrollTop =
      !keyword && current
        ? current.offsetTop - (viewport.clientHeight - current.offsetHeight) / 2
        : 0;
  }, [book.chapters, book.lastReadChapter, keyword, reverse, searchContent]);

  return (
    <ScrollArea
      label="章节目录"
      className={styles.chapterList ?? ''}
      viewportRef={viewportRef}
      gutter="reserved"
    >
      {chapters.length ? (
        chapters.map((chapter) => (
          <button
            key={chapter.index}
            ref={chapter.index === book.lastReadChapter ? currentRef : undefined}
            className={styles.chapter}
            disabled={chapter.isVolume}
            aria-current={chapter.index === book.lastReadChapter ? 'true' : undefined}
            onClick={() => onJump(chapter.index)}
          >
            {chapter.title}
            {chapter.index === book.lastReadChapter ? ' · 当前' : ''}
          </button>
        ))
      ) : (
        <p>没有匹配的章节</p>
      )}
    </ScrollArea>
  );
}
