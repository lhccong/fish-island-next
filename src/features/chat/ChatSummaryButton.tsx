import { ListChecks } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { bigFishSummaryCommand } from './big-fish-summary';
import { useChatSummary } from './use-chat-summary';

export function ChatSummaryButton() {
  const summary = useChatSummary();
  return (
    <Button
      variant="secondary"
      aria-label={bigFishSummaryCommand}
      title={bigFishSummaryCommand}
      disabled={summary.disabled}
      onClick={summary.send}
    >
      <ListChecks size={20} aria-hidden="true" />
    </Button>
  );
}
