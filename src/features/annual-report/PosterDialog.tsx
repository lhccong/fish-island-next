import { useEffect, useRef, useState, type RefObject } from 'react';
import type { AnnualReport } from '@/domain/annual-report';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Switch } from '@/shared/ui/Switch';
import { posterContent } from './poster-content';
import { drawPoster, palette } from './draw-poster';
import { PosterActions } from './PosterActions';
import styles from './Poster.module.css';

type Preview =
  | { kind: 'drawing' }
  | { kind: 'failed' }
  | { kind: 'ready'; file: File; url: string; description: string };

interface Props {
  report: AnnualReport;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

export function PosterDialog({ report, onClose, returnFocusRef }: Props) {
  const [colors] = useState(palette);
  const [withPhrase, setWithPhrase] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<Preview>({ kind: 'drawing' });
  const region = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let url: string | undefined;
    async function render() {
      try {
        const data = posterContent(report, withPhrase);
        const file = await drawPoster(data, colors, signal);
        if (signal.aborted) return;
        url = URL.createObjectURL(file);
        const image = new Image();
        image.src = url;
        await image.decode();
        const description = [
          data.year + ' 年度海报',
          data.nickname,
          '年度摸鱼人格' + data.persona,
          data.times,
          data.speech,
          data.phrase,
          ...data.stats.map((stat) => stat.label + stat.number + stat.unit),
        ]
          .filter(Boolean)
          .join('，');
        if (!signal.aborted) setPreview({ kind: 'ready', file, url, description });
      } catch {
        if (!signal.aborted) setPreview({ kind: 'failed' });
      }
    }
    void render();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [report, withPhrase, colors, attempt]);

  return (
    <Dialog
      open
      layer="nested"
      title="分享年度海报"
      description="预览、复制、分享或保存你的年度海报。"
      hideTitle
      hideDescription
      showCloseAction={false}
      dismissLabel="关闭海报"
      initialFocusRef={region}
      returnFocusRef={returnFocusRef}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      className={'annual-report ' + styles.dialog}
      dismissClassName={styles.dismiss ?? ''}
    >
      <header className={styles.header}>分享年度海报</header>
      <ScrollArea
        label="海报预览"
        gutter="reserved"
        fillContent
        viewportRef={region}
        className={styles.stage ?? ''}
      >
        {preview.kind === 'drawing' ? (
          <LoadingIndicator>正在生成海报…</LoadingIndicator>
        ) : preview.kind === 'failed' ? (
          <div className={styles.error}>
            <p role="alert">海报生成失败，请重试。</p>
            <Button
              onClick={() => {
                region.current?.focus();
                setPreview({ kind: 'drawing' });
                setAttempt((value) => value + 1);
              }}
            >
              重新生成
            </Button>
          </div>
        ) : (
          <div className={styles.preview}>
            <img src={preview.url} alt={preview.description} width={1080} height={1620} />
          </div>
        )}
      </ScrollArea>
      <footer className={styles.footer}>
        {report.chat.phrase && (
          <div className={styles.choice}>
            展示口头禅
            <Switch
              label="展示口头禅"
              checked={withPhrase}
              onCheckedChange={(checked) => {
                setPreview({ kind: 'drawing' });
                setWithPhrase(checked);
              }}
            />
          </div>
        )}
        {preview.kind === 'ready' && <PosterActions file={preview.file} url={preview.url} />}
      </footer>
    </Dialog>
  );
}
