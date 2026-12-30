import type { ReactNode } from 'react';
import type { AdminPort, AdminTitle } from '@/domain/admin';
import { TitleEditor } from './TitleEditor';
import { AdminTime } from './AdminTime';
import { AdminList } from './AdminList';
import styles from './Admin.module.css';
export function TitleList({
  port,
  renderPreview,
}: {
  port: AdminPort;
  renderPreview: (title: AdminTitle) => ReactNode;
}) {
  return (
    <AdminList
      port={port}
      section="title"
      columns={[
        { key: 'id', label: 'ID', render: (v) => v.id },
        {
          key: 'name',
          label: '称号名称',
          render: (v) => (
            <div className={styles.titleName}>
              <span>{v.name}</span>
              {renderPreview(v)}
            </div>
          ),
          primary: true,
        },
        {
          key: 'createdAt',
          label: '创建时间',
          render: (v) => <AdminTime value={v.createdAt} />,
          sortField: 'createTime',
        },
        {
          key: 'updatedAt',
          label: '更新时间',
          render: (v) => <AdminTime value={v.updatedAt} />,
          sortField: 'updateTime',
        },
      ]}
      editor={(v, onClose, onSaved) => (
        <TitleEditor port={port} {...(v ? { title: v } : {})} {...{ onClose, onSaved }} />
      )}
    />
  );
}
