import { useState } from 'react';
import type { AdminPort, AdminTitle } from '@/domain/admin';
import { EditorFrame, type EditorProps } from './EditorFrame';
import { Field } from './fields';
export function TitleEditor({
  port,
  title,
  ...props
}: EditorProps & { port: AdminPort; title?: AdminTitle }) {
  const [name, setName] = useState(title?.name ?? '');
  const initialImage = title?.imageUrl ?? '';
  const [imageUrl, setImageUrl] = useState(initialImage);
  return (
    <EditorFrame
      {...props}
      size="compact"
      title={title ? '修改称号' : '新建称号'}
      onSubmit={(s) =>
        port.saveTitle(
          {
            id: title?.id ?? '',
            name,
            ...(imageUrl.trim() === initialImage ? {} : { imageUrl: imageUrl.trim() }),
          },
          s,
        )
      }
    >
      <Field
        label="称号名称"
        required
        value={name}
        maxLength={64}
        onChange={(e) => setName(e.target.value)}
      />
      <Field
        label="称号图片地址（选填）"
        value={imageUrl}
        placeholder="https://"
        maxLength={256}
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        onChange={(e) => setImageUrl(e.target.value)}
      />
    </EditorFrame>
  );
}
