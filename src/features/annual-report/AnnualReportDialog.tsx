import { useRef, useState, type RefObject } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Share2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import type { ReportSession } from './use-report-session';
import { useReport } from './use-report';
import { Chapter } from './Chapter';
import { PosterDialog } from './PosterDialog';
import { Seascape } from './Seascape';
import styles from './Report.module.css';

const chapters = [
  '岛上的声音',
  '鱼小圈',
  '红包与心意',
  '农场来客',
  '伙伴冒险',
  '积分日历',
  '我的称号',
  '全岛之最',
  '岛主来信',
  '摸鱼人格',
] as const;
interface Props {
  session: ReportSession;
  name: string;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export default function AnnualReportDialog({ session, name, returnFocusRef, onClose }: Props) {
  const { state, request } = useReport(session);
  const [chapter, setChapter] = useState(0);
  const [posterOpen, setPosterOpen] = useState(false);
  const posterButton = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const region = useRef<HTMLDivElement>(null);
  const report = state.kind === 'ready' ? state.report : null;
  const last = chapter === chapters.length - 1;
  const island = chapters[chapter] === '全岛之最';
  const letter = chapters[chapter] === '岛主来信';
  const cutoff = island ? report?.island.asOf : report?.generatedAt;
  function submit(year?: number) {
    region.current?.focus({ preventScroll: true });
    region.current?.scrollTo({ top: 0 });
    void request(year);
  }
  function go(to: number) {
    if (!report || to < 0 || to >= chapters.length) return;
    if (to === 0) region.current?.focus({ preventScroll: true });
    region.current?.scrollTo({ top: 0 });
    setChapter(to);
  }
  return (
    <Dialog
      open
      title="年终总结"
      description="你的摸鱼岛年度回忆。生成后可用左右方向键切换章节。"
      hideTitle
      hideDescription
      returnFocusRef={returnFocusRef}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      dismissLabel="关闭年终总结"
      dismissClassName={styles.dismiss ?? ''}
      showCloseAction={false}
      className={`annual-report ${styles.dialog}`}
      initialFocusRef={region}
    >
      <div
        className={styles.reader}
        onKeyDown={(e) => {
          if (!report || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            go(chapter + (e.key === 'ArrowRight' ? 1 : -1));
          }
        }}
      >
        <header className={styles.header}>
          <span>摸鱼岛{report ? ' · ' + report.year : ''} 年终总结</span>
          {report && (
            <span aria-live="polite">
              {chapters[chapter]} · {chapter + 1} / {chapters.length}
            </span>
          )}
          {report && (
            <div className={styles.progress} aria-hidden>
              {chapters.map((name, i) => (
                <i key={name} data-active={i <= chapter} />
              ))}
            </div>
          )}
        </header>
        <ScrollArea
          label="年终总结正文"
          gutter="reserved"
          fillContent
          viewportRef={region}
          className={styles.scroll ?? ''}
        >
          {state.kind === 'reading' ? (
            <LoadingIndicator>正在读取年终总结…</LoadingIndicator>
          ) : state.kind === 'generating' ? (
            <div className={styles.generating}>
              <Seascape chapter={-1} persona={null} sailing />
              <LoadingIndicator compact>
                <strong>正在生成你的年终总结</strong>
              </LoadingIndicator>
              <p>
                关闭弹窗后会继续生成。
                <br />
                稍后点头像，选择「年终总结」即可查看。
              </p>
              <Button onClick={onClose}>稍后再看</Button>
            </div>
          ) : state.kind === 'error' ? (
            <div className={styles.error}>
              <p role="alert">{state.message}</p>
            </div>
          ) : (
            <article
              className={styles.story}
              data-compact-art={island || letter}
              data-letter={letter}
              key={chapter}
              onTouchStart={(e) => {
                const point = e.touches[0];
                touch.current =
                  e.touches.length === 1 && point ? { x: point.clientX, y: point.clientY } : null;
              }}
              onTouchEnd={(e) => {
                const start = touch.current;
                touch.current = null;
                const point = e.changedTouches[0];
                if (!point || !start) return;
                const dx = point.clientX - start.x;
                if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(point.clientY - start.y) * 2)
                  go(chapter + (dx < 0 ? 1 : -1));
              }}
            >
              <Seascape
                chapter={report ? chapter : -1}
                persona={last && report ? report.persona.key : null}
              />
              <div className={styles.copy} aria-live="polite">
                {state.kind === 'invitation' ? (
                  <>
                    <p className={styles.kicker}>{name}，展信佳</p>
                    <h3>
                      <strong>{state.year}</strong>在岛上的这一年
                    </h3>
                    <p>从常说的那句话，到最惦记你家菜园的人，一起翻翻今年的故事。</p>
                    <p className={styles.notice}>
                      每个账号只能生成一次。年度记录从 {state.year} 年 1 月 1
                      日算起，赞助金额从上岛那天算起。生成后可以随时回看，数据不再更新。
                    </p>
                  </>
                ) : (
                  report && <Chapter report={report} index={chapter} />
                )}
              </div>
            </article>
          )}
        </ScrollArea>
        <footer className={styles.footer} data-finale={last}>
          {state.kind === 'invitation' && (
            <Button onClick={() => submit(state.year)}>
              生成我的年终总结
              <ArrowRight size={16} aria-hidden />
            </Button>
          )}
          {state.kind === 'error' && <Button onClick={() => submit()}>重新查询</Button>}
          {report && cutoff && (
            <>
              {!letter && (
                <time dateTime={cutoff}>
                  截至 {cutoff.slice(5, 10).replace('-', '月')}日 {cutoff.slice(11, 16)}
                </time>
              )}
              <Button disabled={chapter === 0} variant="secondary" onClick={() => go(chapter - 1)}>
                <ArrowLeft size={16} aria-hidden />
                回看
              </Button>
              <Button
                variant={last ? 'secondary' : 'primary'}
                onClick={() => go(last ? 0 : chapter + 1)}
              >
                {last ? (
                  <>
                    再读一遍
                    <RotateCcw size={16} aria-hidden />
                  </>
                ) : (
                  <>
                    {chapters[chapter + 1]}
                    <ArrowRight size={16} aria-hidden />
                  </>
                )}
              </Button>
              {last && (
                <Button ref={posterButton} onClick={() => setPosterOpen(true)}>
                  <Share2 size={16} aria-hidden />
                  生成海报
                </Button>
              )}
            </>
          )}
        </footer>
      </div>
      {posterOpen && report && (
        <PosterDialog
          report={report}
          returnFocusRef={posterButton}
          onClose={() => setPosterOpen(false)}
        />
      )}
    </Dialog>
  );
}
