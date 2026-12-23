import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import {
  people,
  siteName,
  plans,
  trainingCost,
  maxLevel,
  recruitCost,
  petJobs,
  petBonus,
  type Town,
  type PetJob,
  type Command,
} from '@/domain/town';
import styles from './Town.module.css';

const descriptions = {
  roam: '沿街捡金币，每分钟 +8',
  greet: '每座商业或度假建筑 +3',
  help: '在岗员工每级 +4',
};
export function Residents({
  town,
  pet,
  submit,
  busy,
}: {
  town: Town;
  pet: boolean;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}) {
  if (pet)
    return (
      <div className={styles.body}>
        <div className={styles.profile}>
          <img src="/assets/town/cat.png" alt="" />
          <div>
            <h3>橘子</h3>
            <p>小镇伙伴 · +{petBonus(town)} / 分钟</p>
          </div>
        </div>
        {(Object.keys(petJobs) as PetJob[]).map((job) => (
          <div className={styles.selection} key={job}>
            <div>
              <b>{petJobs[job]}</b>
              <p>{descriptions[job]}</p>
            </div>
            <Button
              aria-label={petJobs[job]}
              aria-pressed={town.pet === job}
              variant={town.pet === job ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                if (town.pet !== job) void submit({ type: 'pet', job });
              }}
            >
              {town.pet === job ? '当前' : '+' + petBonus({ ...town, pet: job }) + ' / 分'}
            </Button>
          </div>
        ))}
      </div>
    );
  return (
    <div className={styles.body}>
      <p>每级增收 4 / 分钟，匹配专长时翻倍。</p>
      {people.map(({ name, job, sector }, worker) => {
        const level = town.levels[worker]!;
        const at = town.sites.findIndex((site) => site?.worker === worker);
        const cost = level ? trainingCost(level) : recruitCost;
        const action = level ? '培养' : '招募';
        return (
          <div className={styles.member} key={name}>
            <div className={styles.selection}>
              <div className={styles.row}>
                <img alt="" src={'/assets/town/person' + worker + '.png'} />
                <div>
                  <b>
                    {name}
                    {level ? ' Lv.' + level : ''}
                  </b>
                  <p>
                    {sector} · {job}
                  </p>
                </div>
              </div>
              <Button
                variant={level ? 'secondary' : 'primary'}
                aria-label={action + name}
                disabled={busy || level >= maxLevel || town.coins < cost}
                onClick={() => void submit({ type: level ? 'train' : 'hire', worker })}
              >
                {level >= maxLevel ? '满级' : action + ' ' + cost}
              </Button>
            </div>
            {!!level && (
              <Select
                label={name + '的岗位'}
                disabled={busy}
                value={String(at)}
                options={[
                  { value: '-1', label: '待命' },
                  ...town.sites.flatMap((site, i) =>
                    site
                      ? [
                          {
                            value: String(i),
                            label:
                              i +
                              1 +
                              ' 号 · ' +
                              siteName(site) +
                              (site.worker !== null && i !== at
                                ? '（有人）'
                                : plans[site.kind].sector === sector
                                  ? ' · 专长'
                                  : ''),
                            disabled: site.worker !== null && i !== at,
                          },
                        ]
                      : [],
                  ),
                ]}
                onValueChange={(value) =>
                  void submit({
                    type: 'assign',
                    worker,
                    plot: value === '-1' ? null : Number(value),
                  })
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
