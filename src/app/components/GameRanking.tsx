import { lazy } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/features/auth';
import { Ranking } from '@/features/game-ranking';
import { createRankingClient } from '@/infrastructure/game-ranking';
import { hasBoard } from '@/domain/game-ranking';
import { apiBaseUrl } from '@/app/config/api';
import { gameTitles, type GameId } from './game-windows-context';

const client = createRankingClient(apiBaseUrl);
const RankedRound = lazy(() => import('./RankedRound'));

export function GameRanking({ game }: { game: GameId }) {
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  if (!hasBoard(game)) return null;
  const user = session.status === 'authenticated' ? session.user.id : null;
  return (
    <Ranking
      key={game + ':' + (user ?? '')}
      game={game}
      title={gameTitles[game]}
      service={client}
      loggedIn={!!user}
      onLogin={() => navigate('/user/login', { state: { backgroundLocation: location } })}
      Round={RankedRound}
    />
  );
}
