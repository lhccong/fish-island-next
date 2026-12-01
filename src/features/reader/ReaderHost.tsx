import { useLayoutEffect, useRef } from 'react';
import { BookOpen } from 'lucide-react';
import { WindowDockItems, WindowResumeButton } from '@/shared/ui/FloatingWindow';
import type { ReaderController } from './controller';
import { useReader } from './use-reader';
import { ReaderSurface } from './ReaderSurface';

export function ReaderHost({
  controller,
  pageActive,
}: {
  controller: ReaderController;
  pageActive: boolean;
}) {
  const activeId = useReader(controller, (state) => state.activeId);
  const hidden = useReader(controller, (state) => state.hidden);
  const floating = useReader(controller, (state) => state.settings.floating);
  const launch = useReader(controller, (state) => state.launch.version);
  const resumeRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (hidden) resumeRef.current?.focus({ preventScroll: true });
  }, [hidden]);
  if (!activeId) return null;
  const collapsed = hidden || (!floating && !pageActive);
  return (
    <>
      <ReaderSurface key={launch} controller={controller} hidden={collapsed} />
      {collapsed && (
        <WindowDockItems>
          <WindowResumeButton
            ref={resumeRef}
            label="恢复阅读窗口"
            onClick={() => {
              const state = controller.getState();
              if (!state.settings.floating) state.configure({ ...state.settings, floating: true });
              state.resume();
            }}
          >
            <BookOpen size={18} aria-hidden="true" />
          </WindowResumeButton>
        </WindowDockItems>
      )}
    </>
  );
}
