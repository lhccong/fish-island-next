import { Bold, Eye, Heading2, ImagePlus, Italic, List, Quote, SquareCode } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './ForumEditor.module.css';

export interface ForumFormat {
  mark: string;
  sample: string;
  block?: true;
}

const formats = [
  { label: '插入小标题', icon: Heading2, mark: '## ', sample: '小标题', block: true },
  { label: '加粗', icon: Bold, mark: '**', sample: '加粗文字' },
  { label: '斜体', icon: Italic, mark: '*', sample: '斜体文字' },
  { label: '插入引用', icon: Quote, mark: '> ', sample: '引用文字', block: true },
  { label: '插入列表', icon: List, mark: '- ', sample: '列表项', block: true },
  { label: '行内代码', icon: SquareCode, mark: '`', sample: '代码' },
] as const;

export function ForumEditorToolbar({
  preview,
  disabled,
  uploading,
  onFormat,
  onTogglePreview,
  onUpload,
}: {
  preview: boolean;
  disabled: boolean;
  uploading: boolean;
  onFormat: (format: ForumFormat) => void;
  onTogglePreview: () => void;
  onUpload: () => void;
}) {
  return (
    <div className={styles.toolbar} data-preview={preview}>
      <div className={styles.formats} role="group" aria-label="Markdown 格式">
        {formats.map(({ icon: Icon, label, ...format }) => (
          <Button
            key={label}
            variant="secondary"
            title={label}
            aria-label={label}
            disabled={disabled}
            onClick={() => onFormat(format)}
          >
            <Icon size={16} aria-hidden="true" />
          </Button>
        ))}
      </div>
      <div className={styles.tools}>
        <Button
          variant="secondary"
          className={styles.togglePreview ?? ''}
          aria-pressed={preview}
          onClick={onTogglePreview}
        >
          <Eye size={16} aria-hidden="true" />
          {preview ? '继续编辑' : '预览正文'}
        </Button>
        <Button variant="secondary" disabled={disabled || uploading} onClick={onUpload}>
          {uploading ? (
            <LoadingIndicator compact>正在上传图片…</LoadingIndicator>
          ) : (
            <>
              <ImagePlus size={16} aria-hidden="true" />
              上传图片
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
