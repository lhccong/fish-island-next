import { useId } from 'react';
import {
  Coins,
  Gift,
  MessagesSquare,
  Crown,
  Sprout,
  Castle,
  Award,
  Carrot,
  Compass,
  Dices,
  Hammer,
  HeartHandshake,
  MessageCircleHeart,
  Medal,
  Megaphone,
  MountainSnow,
  NotebookPen,
  Radio,
  Repeat2,
  Shell,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import type { PersonaKey } from '@/domain/annual-report';
import styles from './Seascape.module.css';

const symbols = [MessagesSquare, MessageCircleHeart, Gift, Sprout, Castle, Coins, Award, Crown];

const emblems: Record<PersonaKey, LucideIcon> = {
  host: Megaphone,
  echo: Repeat2,
  night: Radio,
  journal: NotebookPen,
  giver: HeartHandshake,
  catcher: Gift,
  popular: Sparkles,
  farmer: Carrot,
  smith: Hammer,
  climber: MountainSnow,
  spinner: Dices,
  collector: Medal,
  allround: Trophy,
  newcomer: Compass,
  quiet: Shell,
};

interface Props {
  chapter: number;
  persona: PersonaKey | null;
  sailing?: boolean;
}

export function Seascape({ chapter, persona, sailing }: Props) {
  const id = useId();
  const Symbol = persona ? emblems[persona] : symbols[chapter];
  const boatX = chapter < 0 || persona ? 83 : 74 + (chapter * 146) / (symbols.length - 1);
  return (
    <svg viewBox="0 0 340 340" aria-hidden="true" className={styles.art}>
      <defs>
        <clipPath id={id}>
          <circle cx="170" cy="168" r="144" />
        </clipPath>
        <clipPath id={id + '-portrait'}>
          <circle cx="170" cy="138" r="67" />
        </clipPath>
        <path id={id + '-star'} d="M0-10Q1-1 9 0Q1 1 0 10Q-1 1-9 0Q-1-1 0-10" />
      </defs>
      <circle
        cx="170"
        cy="168"
        r="159"
        fill="none"
        stroke="var(--color-report-line)"
        strokeDasharray="2 7"
        className={styles.orbit}
      />
      <g clipPath={`url(#${id})`}>
        <circle cx="170" cy="168" r="144" fill="var(--color-report-sky)" />
        <circle
          cx="170"
          cy="152"
          r="114"
          fill="none"
          stroke="var(--color-report-sun)"
          strokeWidth="14"
          opacity=".55"
          className={styles.ripple}
        />
        <circle cx="170" cy="152" r="98" fill="var(--color-report-sun)" />
        <g className={styles.clouds} fill="var(--color-report-foam)">
          <path d="M16 152q8-21 29-14q17-31 39-1q15-5 24 15zM230 124q7-16 28-11q19-34 38-2q15-2 27 13z" />
          <path
            d="M7 173h60m-20-10h47m176-30h55m-91 4h20"
            fill="none"
            stroke="var(--color-report-foam)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
        <g className={styles.emblem} key={chapter}>
          {persona && (
            <g>
              <circle cx="170" cy="137" r="64" fill="var(--color-report-foam)" />
              <circle
                cx="170"
                cy="137"
                r="57"
                fill="none"
                stroke="var(--color-report-swell)"
                strokeWidth="2"
                strokeDasharray="2 5"
              />
              <g fill="var(--color-report-ink)">
                <use href={'#' + id + '-star'} x="99" y="110" />
                <use href={'#' + id + '-star'} x="238" y="89" />
              </g>
            </g>
          )}
          {Symbol ? (
            <Symbol
              x="130"
              y="97"
              width="80"
              height="80"
              strokeWidth={1.6}
              color="var(--color-report-hull)"
            />
          ) : (
            <image
              x="102"
              y="70"
              width="136"
              height="136"
              href="/pwa/app-192.png?v=moyudao-4"
              clipPath={`url(#${id}-portrait)`}
            />
          )}
        </g>
        <path
          className={styles.swell}
          d="M-20 205 Q33 175 87 192T204 195T366 177V337H-20Z"
          fill="var(--color-report-foam)"
        />
        <path
          className={styles.wave}
          d="M-20 212Q34 183 87 199T206 202T366 184V348H-20Z"
          fill="var(--color-report-swell)"
        />
        <path
          className={styles.swell}
          d="M-20 223Q50 263 149 233T368 225V349H-20Z"
          fill="var(--color-report-tide)"
        />
        <g
          fill="none"
          stroke="var(--color-report-foam)"
          strokeLinecap="round"
          strokeWidth="3.25"
          className={styles.reflections}
        >
          <path d="M39 211l24-2m122 13q25-8 37-8m-117 44q24 1 45-5m24-4 16-4m-24 40 21-5m-48-7 10 1m84-19 18 2" />
        </g>
        <g className={sailing ? styles.sailing : undefined} transform={`translate(${boatX},195)`}>
          <g className={styles.boat} strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 33V-9" stroke="var(--color-report-hull)" strokeWidth="3" />
            <path d="M22-11L42-6 22-1Z" fill="var(--color-report-tide)" />
            <path
              d="M16 1-2 28h18zM25 4l15 24H25z"
              fill="var(--color-report-foam)"
              stroke="var(--color-report-hull)"
              strokeWidth="1.6"
            />
            <path d="M-5 33h52L36 45H6z" fill="var(--color-report-hull)" />
            <path
              d="M-10 46q9-6 18 0t18 0t18 0t16 0"
              fill="none"
              stroke="var(--color-report-foam)"
              strokeWidth="3"
            />
          </g>
        </g>
      </g>
      <path
        className={styles.gulls}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M27 91q10-2 15 6q3-9 14-11M53 69q6-2 11 4q2-6 9-8M254 60q10-1 15 6q4-10 14-11"
      />
      <g fill="var(--color-report-swell)" className={styles.stars}>
        <use href={'#' + id + '-star'} x="111" y="30" />
        <use href={'#' + id + '-star'} x="289" y="85" />
        <use href={'#' + id + '-star'} x="31" y="251" />
        <use href={'#' + id + '-star'} x="271" y="282" />
      </g>
    </svg>
  );
}
