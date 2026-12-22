import { toolKeys, type Tool } from '@/domain/scratch';
import { Select } from '@/shared/ui/Select';
import { brushes, toolImage } from './tools';
import styles from './Scratch.module.css';

const options = toolKeys.map((value) => ({
  value,
  label: brushes[value].name,
  icon: <img className={styles.toolArt} src={toolImage(value)} width={26} height={26} alt="" />,
}));

export function ToolPicker({ tool, choose }: { tool: Tool; choose: (tool: Tool) => void }) {
  return (
    <Select
      label="刮奖工具"
      options={options}
      value={tool}
      className={styles.tool ?? ''}
      onValueChange={(value) => {
        const key = toolKeys.find((k) => k === value);
        if (key) choose(key);
      }}
    />
  );
}
