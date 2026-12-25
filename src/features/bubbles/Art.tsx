import { colors, type Color } from '@/domain/bubbles';

const symbols: Record<Color, string> = {
  rose: 'M0 8C-19 -5 -5 -12 0 -5C5 -12 19 -5 0 8',
  blue: 'M0 -9L7.5 0 0 9 -7.5 0Z',
  gold: 'M0 -9L3 -3 9 -2 4 2 5 8 0 5 -5 8 -4 2 -9 -2 -3 -3Z',
  mint: 'M0 -8A8 8 0 1 0 0 8A8 8 0 1 0 0 -8M0 -4A4 4 0 1 0 0 4A4 4 0 1 0 0 -4',
  violet: 'M-3 -8H3V-3H8V3H3V8H-3V3H-8V-3H-3Z',
};

export function Art({ prefix }: { prefix: string }) {
  return (
    <>
      <defs>
        {colors.map((color) => (
          <g key={color}>
            <radialGradient id={prefix + 'shade' + color} cx="38%" cy="33%" r="71%">
              <stop
                stopColor={
                  'color-mix(in srgb, var(--color-bubble-' +
                  color +
                  '), var(--color-bubble-light) 29%)'
                }
              />
              <stop offset=".55" stopColor={'var(--color-bubble-' + color + ')'} />
              <stop
                offset=".9"
                stopColor={
                  'color-mix(in srgb, var(--color-bubble-' +
                  color +
                  '), var(--color-bubble-reef) 39%)'
                }
              />
              <stop offset="1" stopColor={'var(--color-bubble-' + color + ')'} />
            </radialGradient>
            <g id={prefix + color}>
              <circle r="19.6" cy="1" fill="var(--color-bubble-reef)" opacity=".58" />
              <circle
                r="18.8"
                stroke="var(--color-bubble-light)"
                strokeOpacity=".55"
                fill={'url(#' + prefix + 'shade' + color + ')'}
              />
              <path
                d={symbols[color]}
                fillRule="evenodd"
                fill="var(--color-bubble-reef)"
                opacity=".64"
              />
              <ellipse cx="-2" cy="-13" rx="6.4" ry="2.5" transform="rotate(-29)" opacity=".85" />
              <circle cx="-13" cy="-4" r="1.7" />
              <path
                d="M1 15Q10 15 14 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                opacity=".44"
                strokeLinecap="round"
              />
            </g>
          </g>
        ))}
        <path id={prefix + 'fish'} d="M0 0Q13 -12 26 -2L36 -7 33 0 36 7 26 2Q13 12 0 0" />
        <path
          id={prefix + 'coral'}
          d="M0 0q4 -32 -4 -78M-2 -27q-16 -7 -20 -20v-18M-2 -45q20 -5 18 -30M15 -61q14 -3 15 -18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="8"
        />
      </defs>
      <g opacity=".07">
        <path d="M80 0H200L0 380V160ZM230 0H270L0 455V420ZM310 0H390L190 370Z" />
      </g>
      <g opacity=".18">
        <use href={'#' + prefix + 'fish'} transform="translate(310 281)" />
        <use href={'#' + prefix + 'fish'} transform="translate(285 300) scale(.66)" />
        <use href={'#' + prefix + 'fish'} transform="translate(334 310) scale(.5)" />
        <use href={'#' + prefix + 'fish'} transform="translate(99 350) scale(-.85 .85)" />
        <use href={'#' + prefix + 'fish'} transform="translate(72 368) scale(-.54 .54)" />
        <g fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="34" cy="265" r="12" />
          <circle cx="51" cy="238" r="5" />
          <circle cx="356" cy="382" r="8" />
          <circle cx="374" cy="358" r="4" />
        </g>
      </g>
      <path
        fill="var(--color-bubble-deep)"
        opacity=".55"
        d="M0 360Q43 379 62 432T189 483Q288 480 323 433T400 367V540H0Z"
      />
      <g color="var(--color-bubble-mint)" opacity=".55">
        <use href={'#' + prefix + 'coral'} transform="translate(26 516) rotate(12)" />
        <use href={'#' + prefix + 'coral'} transform="translate(375 528) scale(-1.1 1.1)" />
      </g>
      <path
        fill="var(--color-bubble-reef)"
        d="M0 460Q32 471 45 495Q70 483 112 518L279 522Q340 482 357 489Q379 459 400 460V540H0Z"
      />
      <g color="var(--color-bubble-rose)">
        <use href={'#' + prefix + 'coral'} transform="translate(70 540) scale(.72) rotate(21)" />
        <use
          href={'#' + prefix + 'coral'}
          transform="translate(330 540) scale(-.7 .7) rotate(14)"
        />
      </g>
      <g stroke="var(--color-bubble-reef)" strokeWidth="3" strokeLinejoin="round">
        <path
          fill="var(--color-bubble-gold)"
          d="M153 507Q130 493 131 472L148 479L146 458L178 489H222L254 458L252 479L269 472Q270 493 247 507"
        />
        <path
          fill="var(--color-bubble-mint)"
          d="M143 540Q135 511 161 487Q169 477 200 491Q231 477 239 487Q265 511 257 540"
        />
        <path fill="var(--color-bubble-light)" d="M156 540C154 493 246 493 244 540" />
      </g>
      <g fill="var(--color-bubble-reef)">
        <ellipse cx="167" cy="501" rx="5" ry="8" />
        <ellipse cx="233" cy="501" rx="5" ry="8" />
        <circle cx="191" cy="518" r="2.5" />
        <circle cx="209" cy="518" r="2.5" />
        <path d="M187 528Q200 541 213 528Q200 533 187 528" />
      </g>
      <circle cx="168" cy="499" r="2" />
      <circle cx="234" cy="499" r="2" />
      <path
        stroke="var(--color-bubble-line)"
        strokeDasharray="6 7"
        strokeWidth="2"
        d="M0 409H400"
      />
      <path fill="var(--color-bubble-line)" d="M0 402L11 409 0 416ZM400 402L389 409 400 416Z" />
    </>
  );
}
