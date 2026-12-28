import {
  Ship,
  ChartNoAxesCombined,
  Route,
  Trees,
  Fence,
  Hammer,
  UsersRound,
  PawPrint,
} from 'lucide-react';
import styles from './Town.module.css';
const tabs = [
  { name: '经营', Icon: ChartNoAxesCombined },
  { name: '群岛', Icon: Ship },
  { name: '建造', Icon: Hammer },
  { name: '景观', Icon: Trees },
  { name: '道路', Icon: Route },
  { name: '围栏', Icon: Fence },
  { name: '员工', Icon: UsersRound },
  { name: '宠物', Icon: PawPrint },
] as const;
export function TownTabs({ tab, switchTab }: { tab: string; switchTab: (tab: string) => void }) {
  return (
    <nav aria-label="小镇管理" className={styles.tabs}>
      {tabs.map(({ name, Icon }) => (
        <button
          key={name}
          type="button"
          aria-pressed={tab === name}
          onClick={() => switchTab(name)}
        >
          <Icon size={17} aria-hidden />
          {name}
        </button>
      ))}
    </nav>
  );
}
