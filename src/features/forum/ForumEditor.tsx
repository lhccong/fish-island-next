import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import {
  forumCategories,
  getForumRegion,
  type ForumCategory,
  type ForumPlace,
  type ForumPort,
  type ForumPost,
  type ForumDraft,
  type ForumMapPort,
} from '@/domain/forum';
import { Select } from '@/shared/ui/Select';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ForumMarkdown } from './ForumMarkdown';
import { ForumEditorToolbar, type ForumFormat } from './ForumEditorToolbar';
import { ForumEditorDialog } from './ForumEditorDialog';
import { ForumLocationPicker } from './ForumLocationPicker';
import type { ForumMapAppearance } from './ForumMapCanvas';
import { useOperation } from './use-operation';
import styles from './ForumEditor.module.css';

export function ForumEditor({
  service,
  map,
  appearance,
  original,
  onSaved,
  onClose,
}: {
  service: ForumPort;
  map: ForumMapPort<HTMLElement>;
  appearance: ForumMapAppearance;
  original: ForumPost | null;
  onSaved: (id: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ForumDraft>(() => ({
    title: original?.title || '',
    content: original?.content || '',
    tags: original?.tags || [],
    coverImage: original?.cover || '',
    category: original?.category ?? 'life',
  }));
  const [preview, setPreview] = useState(false);
  const [tagInput, setTagInput] = useState(() => draft.tags.join(', '));
  const [picking, setPicking] = useState(!original);
  const [location, setLocation] = useState<ForumPlace | null>(() => {
    if (!original?.regionCode || !original.coordinates) return null;
    return {
      ...original.coordinates,
      regionCode: original.regionCode,
      title: getForumRegion(original.regionCode)?.label ?? '已选点位',
      address: '',
    };
  });
  const locationTrigger = useRef<HTMLButtonElement>(null);
  const restoreLocationFocus = useRef(false);
  const operation = useOperation();
  const upload = useOperation();
  const fileInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const previewText = useDeferredValue(draft.content);
  const busy = operation.busy || upload.busy;
  const canSave =
    !busy && Boolean(draft.title.trim() && draft.content.trim() && (location || original));

  useEffect(() => {
    if (!picking && restoreLocationFocus.current) {
      locationTrigger.current?.focus({ preventScroll: true });
      restoreLocationFocus.current = false;
    }
  }, [picking]);

  function openLocationPicker() {
    restoreLocationFocus.current = true;
    setPicking(true);
  }

  function applyFormat({ mark, sample, block }: ForumFormat) {
    const field = bodyInput.current;
    if (!field) return;
    const { selectionStart: start, selectionEnd: end, value } = field;
    const text = value.slice(start, end) || sample;
    const lineBreak = block && start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    const prefix = lineBreak + mark;
    const insertion = block ? prefix + text.replaceAll('\n', '\n' + mark) : prefix + text + mark;
    field.focus({ preventScroll: true });
    field.setRangeText(insertion, start, end, 'end');
    if (start === end)
      field.setSelectionRange(start + prefix.length, start + prefix.length + text.length);
    const content = field.value;
    setDraft((current) => ({ ...current, content }));
  }

  const editor = (
    <form
      className={styles.editor}
      aria-label={original ? '编辑帖子' : '发布帖子'}
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave) return;
        void operation.run(async (signal) => {
          const id = await service.save(
            {
              ...draft,
              title: draft.title.trim(),
              content: draft.content.trim(),
              tags: tagInput.split(/[,，]/),
              ...(location
                ? {
                    regionCode: location.regionCode,
                    coordinates: { latitude: location.latitude, longitude: location.longitude },
                  }
                : {}),
            },
            original?.id || null,
            signal,
          );
          if (!signal.aborted) onSaved(id);
        });
      }}
    >
      <input
        hidden
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        ref={fileInput}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file)
            void upload.run(async (signal) => {
              const url = await service.upload(file, signal);
              if (!signal.aborted)
                setDraft((current) => ({
                  ...current,
                  content: current.content + '\n\n![图片](' + url + ')\n',
                }));
            }, '图片已插入正文');
        }}
      />
      <ScrollArea label="帖子编辑正文" gutter="reserved" className={styles.scroll ?? ''}>
        <div className={styles.contents}>
          <label className={styles.header}>
            标题
            <input
              aria-label="标题"
              required
              maxLength={80}
              value={draft.title}
              disabled={operation.busy}
              onChange={(event) =>
                setDraft((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="输入帖子标题"
            />
          </label>
          <ForumEditorToolbar
            preview={preview}
            disabled={operation.busy}
            uploading={upload.busy}
            onFormat={applyFormat}
            onTogglePreview={() => setPreview((value) => !value)}
            onUpload={() => fileInput.current?.click()}
          />
          <div className={styles.panes} data-preview={preview}>
            <div className={styles.sourcePane}>
              <label htmlFor="forum-editor-body">正文</label>
              <textarea
                id="forum-editor-body"
                ref={bodyInput}
                value={draft.content}
                disabled={operation.busy}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, content: event.target.value }))
                }
                placeholder="开始写作，支持 Markdown"
              />
            </div>
            <div className={styles.previewPane}>
              <h2>预览</h2>
              <ScrollArea label="正文预览" gutter="reserved">
                <div className={styles.previewBody}>
                  {previewText.trim() ? (
                    <ForumMarkdown content={previewText} article />
                  ) : (
                    <p>暂无正文</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
          <div className={styles.properties}>
            <div className={styles.field}>
              <span>帖子分类</span>
              <Select
                label="帖子分类"
                value={draft.category ?? 'life'}
                options={forumCategories}
                disabled={operation.busy}
                onValueChange={(value) =>
                  setDraft((current) => ({ ...current, category: value as ForumCategory }))
                }
              />
            </div>
            <label className={styles.field}>
              标签（用逗号分隔，最多 5 个）
              <input
                value={tagInput}
                disabled={operation.busy}
                onChange={(event) => setTagInput(event.target.value)}
              />
            </label>
            <label className={styles.field}>
              封面图片地址（可选）
              <input
                type="url"
                value={draft.coverImage}
                disabled={operation.busy}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, coverImage: event.target.value }))
                }
              />
            </label>
          </div>
        </div>
      </ScrollArea>
      <footer className={styles.footer}>
        <div className={styles.feedback}>
          {operation.message && <p role="alert">{operation.message}</p>}
          {upload.message && <p role="status">{upload.message}</p>}
          {!operation.message && !upload.message && (
            <span>
              {location?.title ??
                (original && (getForumRegion(original.regionCode ?? '')?.label ?? '未设置地点'))}
            </span>
          )}
        </div>
        <div className={styles.actions}>
          {original && (
            <Button variant="secondary" disabled={busy} onClick={onClose}>
              取消
            </Button>
          )}
          <Button
            ref={locationTrigger}
            variant="secondary"
            disabled={busy}
            onClick={openLocationPicker}
          >
            {original && <MapPin size={16} aria-hidden="true" />}
            {original ? (location ? '更改地点' : '补充地点') : '返回选点'}
          </Button>
          <Button type="submit" disabled={!canSave}>
            {operation.busy ? (
              <LoadingIndicator compact>正在保存…</LoadingIndicator>
            ) : original ? (
              '保存修改'
            ) : (
              '发布帖子'
            )}
          </Button>
        </div>
      </footer>
    </form>
  );

  return (
    <ForumEditorDialog
      picking={picking}
      editing={Boolean(original)}
      onClose={() => {
        if (picking && original) setPicking(false);
        else if (!busy) onClose();
      }}
    >
      {picking ? (
        <ForumLocationPicker
          service={service}
          map={map}
          appearance={appearance}
          initial={location}
          onConfirm={(place) => {
            setLocation(place);
            setPicking(false);
          }}
          onCancel={location || original ? () => setPicking(false) : onClose}
          hasDraft={Boolean(location || original)}
        />
      ) : (
        editor
      )}
    </ForumEditorDialog>
  );
}
