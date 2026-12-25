import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { CheckCheck, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DrawPort } from '@/domain/draw';
import { Button } from '@/shared/ui/Button';
import { defaultDrawPaint } from './DrawPaintPicker';
import { DrawToolbar } from './DrawToolbar';

import { diameter, type Brush } from './brushes';
import { useDrawing } from './useDrawing';
import { PaperPlaceholder } from './PaperPlaceholder';
import styles from './Draw.module.css';
export function DrawCanvas({
  service,
  roomId,
  image,
  editable,
  placeholder,
  onSaved,
  onPending,
}: {
  service: DrawPort;
  roomId: string;
  image: string;
  editable: boolean;
  placeholder: string;
  onSaved: () => void;
  onPending: (pending: boolean) => void;
}) {
  const [paint, setPaint] = useState(defaultDrawPaint);
  const [brush, setBrush] = useState<Brush>('round');
  const [ink, setInk] = useState<Brush>('round');
  const [decoded, setDecoded] = useState({ source: '', failed: false });
  const [retry, setRetry] = useState(0);
  const [size, setSize] = useState(5);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const saving = useRef(false);
  const [edited, setEdited] = useState(false);
  const readImage = Boolean(image) && !(editable && edited);
  const loading = readImage && decoded.source !== image;
  const failed = readImage && decoded.source === image && decoded.failed;
  const writable = editable && !loading && !failed;
  const { canvas, tip, active, canUndo, undo, clear, handlers } = useDrawing(
    writable,
    brush,
    paint,
    size,
    markEdited,
  );
  const abort = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    return () => {
      controller.abort();
      onPending(false);
    };
  }, [onPending]);
  useEffect(() => {
    if (editable && edited) return;
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    if (!image) {
      context.clearRect(0, 0, 900, 600);
      return;
    }

    let cancelled = false;
    const bitmap = new Image();
    bitmap.onload = () => {
      if (!cancelled && !(editable && revision.current)) {
        context.clearRect(0, 0, 900, 600);
        context.drawImage(bitmap, 0, 0, 900, 600);
        setDecoded({ source: image, failed: false });
      }
    };
    bitmap.onerror = () => {
      if (!cancelled) setDecoded({ source: image, failed: true });
    };
    bitmap.src = image;
    return () => {
      cancelled = true;
    };
  }, [image, editable, edited, retry, canvas]);
  async function save() {
    const { signal } = abort.current;
    if (
      !editable ||
      !dirty ||
      active.current ||
      !canvas.current ||
      saving.current ||
      signal.aborted
    )
      return;

    const savedRevision = revision.current;
    const snapshot = canvas.current.toDataURL('image/png');
    saving.current = true;
    setSaveStatus('saving');
    setError('');
    try {
      await service.save(roomId, snapshot, signal);
      if (signal.aborted) return;

      if (revision.current === savedRevision) {
        setDirty(false);
        setSaveStatus('saved');
        onPending(false);
      } else {
        setSaveStatus('idle');
      }
      onSaved();
    } catch (e) {
      if (signal.aborted) return;
      setSaveStatus('idle');
      setError(e instanceof Error ? e.message : '画作保存失败，请重试');
    } finally {
      saving.current = false;
    }
  }
  function markEdited() {
    revision.current++;
    setEdited(true);
    setDirty(true);
    setSaveStatus((status) => (status === 'saved' ? 'idle' : status));
    onPending(true);
  }
  return (
    <>
      {writable && (
        <DrawToolbar
          paint={paint}
          brush={brush}
          size={size}
          canUndo={canUndo}
          onPaint={(value) => {
            setPaint(value);
            if (brush === 'eraser' || brush === 'rainbow') setBrush(ink);
          }}
          onBrush={(value) => {
            setBrush(value);
            if (value !== 'eraser' && value !== 'rainbow') setInk(value);
          }}
          onSize={setSize}
          onUndo={undo}
          onClear={clear}
        />
      )}
      <div className={styles.paperSpace}>
        <div className={styles.paper}>
          <canvas
            ref={canvas}
            width={900}
            height={600}
            aria-label={editable ? '绘画画布，使用触屏或鼠标绘制' : '当前画作'}
            data-revealed={!editable && readImage && !loading && !failed}
            className={writable ? styles.editable : ''}
            {...handlers}
          />
          {writable && (
            <span
              ref={tip}
              hidden
              aria-hidden="true"
              className={styles.tip}
              style={{
                width: `${diameter(brush, size) / 9}%`,
                color: brush === 'eraser' || brush === 'rainbow' ? 'var(--color-draw-ink)' : paint,
              }}
            />
          )}
          {loading ? (
            <div className={styles.paperOverlay}>
              <LoadingIndicator>正在读取画作…</LoadingIndicator>
            </div>
          ) : failed ? (
            <div className={styles.paperOverlay} role="alert">
              画作读取失败
              <Button
                variant="secondary"
                onClick={() => {
                  setDecoded({ source: '', failed: false });
                  setRetry((n) => n + 1);
                }}
              >
                重试
              </Button>
            </div>
          ) : !editable && !image ? (
            <PaperPlaceholder label={placeholder} />
          ) : null}
        </div>
      </div>
      {writable && (
        <div className={styles.canvasFeedback}>
          <div className={styles.canvasStatus}>
            {saveStatus === 'saving' ? (
              <LoadingIndicator compact>正在保存画作…</LoadingIndicator>
            ) : error ? (
              <span role="alert">{error}</span>
            ) : (
              <span role="status" key={saveStatus}>
                {saveStatus === 'saved' && <CheckCheck size={16} aria-hidden="true" />}
                {dirty
                  ? '有未保存的修改'
                  : saveStatus === 'saved'
                    ? '画作已保存'
                    : '保存后其他玩家可见'}
              </span>
            )}
          </div>
          <Button disabled={!dirty || saveStatus === 'saving'} onClick={() => void save()}>
            <Save size={15} aria-hidden="true" />
            保存
          </Button>
        </div>
      )}
    </>
  );
}
