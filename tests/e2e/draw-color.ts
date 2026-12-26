import { expect, type Page, type TestInfo } from '@playwright/test';
export async function checkPalette(page: Page, width: number, info: TestInfo, capture: boolean) {
  const paints = page.getByRole('group', { name: '画笔颜色' });
  await paints.getByRole('button', { name: '朱红' }).click();
  const colorTrigger = page.getByRole('button', { name: '自定义颜色', exact: true });
  await colorTrigger.click();
  if (width > 760) {
    await page.keyboard.press('Escape');
    await expect(colorTrigger).toBeFocused();
    await colorTrigger.click();
  }
  const color = page.getByRole('textbox', { name: '十六进制颜色' });
  const field = page.getByRole('button', { name: /饱和度/ });
  if (width < 760) await field.tap();
  else await field.press('ArrowLeft');
  await expect(color).not.toHaveValue('#d93025');
  await page.getByRole('slider', { name: '色相' }).press('End');
  await expect(page.getByRole('slider', { name: '色相' })).toHaveValue('359');
  if (capture) await page.screenshot({ path: info.outputPath('palette.png') });
  await page.getByRole('button', { name: '桃红', exact: true }).click();
  await expect(color).toHaveValue('#e91e63');
  await color.fill('oops');
  const applyColor = page.getByRole('button', { name: '应用颜色' });
  await applyColor.click();
  await expect(color).toHaveAttribute('aria-invalid', 'true');
  await color.fill('#4f8ac9');
  await applyColor.click();
  await expect(color).toBeHidden();
  await expect(colorTrigger).toHaveAccessibleDescription('当前颜色 #4F8AC9');
}
