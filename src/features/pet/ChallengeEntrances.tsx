import styles from './ChallengeEntrances.module.css';

const challenges = [
  { id: 'boss', title: '宠物 Boss' },
  { id: 'tower', title: '宠物爬塔' },
  { id: 'tournament', title: '武道大会' },
] as const;

export function ChallengeEntrances({
  disabled,
  onSelect,
}: {
  disabled: boolean;
  onSelect: (mode: (typeof challenges)[number]['id']) => void;
}) {
  return (
    <nav className={styles.hub} aria-label="冒险挑战">
      {challenges.map(({ id, title }) => (
        <button
          key={id}
          type="button"
          className={styles.entrance}
          data-mode={id}
          disabled={disabled}
          title={title}
          onClick={() => onSelect(id)}
        >
          <span aria-hidden="true" className={styles.art} />
          {title}
        </button>
      ))}
    </nav>
  );
}
