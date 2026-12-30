import { useState } from 'react';
import { roundRandom, type RankedGame } from '@/domain/game-ranking';
import { escaped } from '@/domain/huarong';
import { outcome } from '@/domain/match-three';
import { score } from '@/domain/snake';
import { Huarong, createHuarongSession } from '@/features/huarong';
import { MatchThree, createMatchSession } from '@/features/match-three';
import { Merge2048, create2048Session } from '@/features/merge-2048';
import { Snake, createSnakeSession } from '@/features/snake';

interface Props {
  game: RankedGame;
  seed: number;
  onProgress: (moves: string) => void;
}

function createRound({ game, seed, onProgress }: Props) {
  const random = roundRandom(seed);
  const memory = { load: () => null, save: () => null };
  let moves = '';
  switch (game) {
    case 'snake':
      return {
        game,
        session: createSnakeSession(memory, random, (direction, next) => {
          moves += direction.charAt(0);
          if (score(next) > 0) onProgress(moves);
        }),
      };
    case '2048':
      return {
        game,
        session: create2048Session(
          {
            load: () => ({ saved: null, bestScore: 0, notice: null }),
            save: () => null,
          },
          random,
          (direction, round) => {
            moves += direction.charAt(0);
            if (round.score > 0) onProgress(moves);
          },
        ),
      };
    case 'matchThree':
      return {
        game,
        session: createMatchSession(memory, random, (from, to, next) => {
          moves += from.toString(36) + to.toString(36);
          if (outcome(next) !== 'playing') onProgress(moves);
        }),
      };
    case 'huarong': {
      const keys = { '-4': 'u', '4': 'd', '-1': 'l', '1': 'r' };
      return {
        game,
        session: createHuarongSession({
          load: memory.load,
          save: ({ rounds: { classic } }) => {
            onProgress(
              escaped(classic.board)
                ? classic.moves.map((m) => m.piece + keys[m.direction]).join('')
                : '',
            );
          },
        }),
      };
    }
  }
}

export default function RankedRound(props: Props) {
  const [round] = useState(() => createRound(props));
  switch (round.game) {
    case 'snake':
      return <Snake ranked active session={round.session} />;
    case '2048':
      return <Merge2048 ranked session={round.session} />;
    case 'matchThree':
      return <MatchThree ranked session={round.session} />;
    case 'huarong':
      return <Huarong ranked session={round.session} />;
  }
}
