import { useRef, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { chapters } from './guide';
import styles from './TownGuide.module.css';

function startingChapter(tab: string, empty: boolean) {
  if (tab === '建造' && empty) return '入门';
  if (tab === '经营' || tab === '群岛') return tab;
  return tab === '员工' || tab === '宠物' ? '日常' : '建造';
}

export function TownGuide({ tab, empty }: { tab: string; empty: boolean }) {
  const [selected, select] = useState<(typeof chapters)[number]['name'] | null>(null);
  const current = selected ?? startingChapter(tab, empty);
  const chapter = chapters.find((item) => item.name === current)!;
  const first = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      title="小镇玩法指引"
      description="按章节查看建造、经营、群岛和日常玩法。"
      hideDescription
      className={styles.dialog ?? ''}
      dismissLabel="关闭玩法指引"
      showCloseAction={false}
      initialFocusRef={first}
      onOpenChange={(open) => {
        if (!open) select(null);
      }}
      trigger={
        <Button variant="inline" className={styles.help} aria-label="玩法指引" title="玩法指引">
          <CircleHelp size={19} aria-hidden />
        </Button>
      }
    >
      <div role="group" aria-label="指引章节" className={styles.nav}>
        {chapters.map(({ name, Icon }) => (
          <Button
            key={name}
            ref={name === current ? first : undefined}
            variant="inline"
            aria-pressed={name === current}
            onClick={() => select(name)}
          >
            <Icon size={16} aria-hidden />
            {name}
          </Button>
        ))}
      </div>
      <ScrollArea
        key={chapter.name}
        gutter="reserved"
        label={chapter.name + '玩法'}
        className={styles.scroll ?? ''}
      >
        <article className={styles.article}>
          <header>
            <img src={'/assets/town/' + chapter.art + '.png'} alt="" width="56" height="56" />
            <div>
              <h3>{chapter.title}</h3>
              <p>{chapter.intro}</p>
            </div>
          </header>
          <ol>
            {chapter.steps.map(([title, detail]) => (
              <li key={title}>
                <h4>{title}</h4>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
        </article>
      </ScrollArea>
    </Dialog>
  );
}
