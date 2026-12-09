import { expect, test } from '@playwright/test';
import { mkdir, rm, truncate, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { builtinSkins } from '../../src/skins/builtin';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: imports and reopens a 30 MB TXT`, async ({
      page,
      hasTouch,
    }, testInfo) => {
      test.setTimeout(90_000);
      const maxBytes = 30 * 1024 * 1024;
      const path = testInfo.outputPath('边界测试.txt');
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, '');
      try {
        await truncate(path, maxBytes + 1);
        await page.addInitScript(
          ({ skin, mode }) => {
            localStorage.setItem('fish-island:skin', skin);
            localStorage.setItem('fish-island:color-mode', mode);
          },
          { skin: skin.id, mode },
        );
        await page.route('**/api/**', (route) => route.abort());
        await page.goto('/reader');
        await expect(page.getByRole('heading', { name: '书架还是空的' })).toBeVisible();
        const trigger = page.getByRole('button', { name: '添加书籍', exact: true });
        if (hasTouch) await trigger.tap();
        else await trigger.click();
        const dialog = page.getByRole('dialog', { name: '添加书籍' });
        await expect(dialog.getByText('最大 30 MB', { exact: false })).toBeVisible();
        const button = dialog.getByRole('button', { name: '导入 TXT' });
        const selectFile = async () => {
          const fileChooser = page.waitForEvent('filechooser');
          if (hasTouch) await button.tap();
          else await button.click();
          await (await fileChooser).setFiles(path);
        };
        await selectFile();
        await expect(dialog.getByRole('alert')).toContainText('请选择不超过 30 MB 的 TXT 文件');
        expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true,
        );
        await dialog.screenshot({ path: testInfo.outputPath('txt-size-error.png') });

        const text = Buffer.alloc(maxBytes, 'Synthetic text for browser storage verification.\n');
        text.write('第一章 开始\n开篇正文\n');
        const tail = '\n第二章 结尾\n全书末尾标记';
        text.write(tail, text.length - Buffer.byteLength(tail));
        await writeFile(path, text);
        await page.evaluate(() => {
          const read = File.prototype.arrayBuffer;
          File.prototype.arrayBuffer = async function () {
            await new Promise((resolve) => setTimeout(resolve, 750));
            return read.call(this);
          };
        });
        await selectFile();
        await expect(dialog.getByRole('status')).toContainText('正在导入');
        await expect(dialog).toBeHidden({ timeout: 25_000 });
        await expect(trigger).toBeFocused();
        await expect(page.getByRole('status')).toContainText('TXT 已导入书架');
        const shelf = await page.evaluate(() => localStorage.getItem('fish-island:reader:v1'));
        expect(shelf).toContain('边界测试');
        expect(shelf).not.toContain('开篇正文');

        await page.reload();
        const card = page.getByRole('article').filter({ hasText: '边界测试' });
        await expect(card).toBeVisible();
        const open = card.getByRole('button', { name: '继续阅读' });
        if (hasTouch) await open.tap();
        else await open.click();
        await expect(page.getByText('开篇正文', { exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );

        await page.reload();
        const directory = card.getByRole('button', { name: '《边界测试》目录' });
        if (hasTouch) await directory.tap();
        else await directory.click();
        const contents = page.getByRole('dialog', { name: '《边界测试》目录' });
        await contents.getByRole('button', { name: '搜索章节名' }).click();
        await contents.getByRole('textbox', { name: '筛选章节' }).fill('全书末尾标记');
        await contents.getByRole('button', { name: '第二章 结尾', exact: true }).click();
        await expect(page.getByText('全书末尾标记', { exact: true })).toBeVisible();

        await page.reload();
        await card.getByRole('button', { name: '继续阅读' }).click();
        await expect(page.getByText('全书末尾标记', { exact: true })).toBeVisible();
        await page.reload();
        await card.getByRole('button', { name: '删除《边界测试》' }).click();
        await page.getByRole('button', { name: '确认删除' }).click();
        await expect(page.getByRole('status')).toContainText('书籍已删除');
        await expect
          .poll(
            () =>
              page.evaluate(
                () =>
                  new Promise<number>((resolve, reject) => {
                    const request = indexedDB.open('fish-island-reader');
                    request.onerror = () => reject(request.error);
                    request.onsuccess = () => {
                      const database = request.result;
                      const count = database.transaction('texts').objectStore('texts').count();
                      count.onerror = () => reject(count.error);
                      count.onsuccess = () => resolve(count.result);
                      database.close();
                    };
                  }),
              ),
            { timeout: 25_000 },
          )
          .toBe(0);
        await page.reload();
        await expect(page.getByRole('heading', { name: '书架还是空的' })).toBeVisible();
      } finally {
        await rm(path, { force: true });
      }
    });

    test(`${skin.id} ${mode}: styled import portal, states and pagination retry`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(60_000);
      await page.addInitScript(
        ({ skin, mode }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skin: skin.id, mode },
      );
      await page.route('**/api/**', (route) => route.abort());
      await page.route('https://covers.test/**', (route) =>
        route.fulfill({ status: 404, body: '' }),
      );
      let state = 'empty';
      let moreAttempt = 0;
      let firstSearch = true;
      let releaseSearch!: () => void;
      const searchGate = new Promise<void>((resolve) => {
        releaseSearch = resolve;
      });
      page.once('close', () => releaseSearch());
      await page.route('**/reader3/searchBookMultiSSE*', async (route) => {
        const params = new URL(route.request().url()).searchParams;
        expect(params.get('accessToken') === 'synthetic-reader-default').toBe(true);
        if (firstSearch) {
          firstSearch = false;
          await searchGate;
        }
        if (state === 'error') {
          await route.fulfill({ status: 503, body: '{}' });
          return;
        }
        const more = Number(params.get('page')) >= 2;
        const last = params.get('page') === '3';
        if (more) {
          expect(params.get('lastIndex')).toBe(last ? '8' : '5');
          moreAttempt++;
          if (moreAttempt === 1) {
            await route.fulfill({
              contentType: 'text/event-stream',
              body: 'data: {"data":[{"name":"分页新增书","bookUrl":"book-more","origin":"source"}],"lastIndex":99}\n\nevent: error\ndata: {"isSuccess":false}\n\n',
            });
            return;
          }
        }
        const data =
          state === 'empty'
            ? []
            : more
              ? [
                  {
                    name: last ? '分页最后书' : '分页新增书',
                    bookUrl: last ? 'book-last' : 'book-more',
                    origin: 'source',
                  },
                ]
              : Array.from({ length: 12 }, (_, index) => ({
                  name: `书籍${index + 1}：一段足够长的小说名字用于窄屏换行验证`,
                  bookUrl: `book-${index}`,
                  origin: 'source',
                  originName: index ? '备用书源' : '主书源 · 长来源名称适配验证',
                  author: '合成作者',
                  kind: '玄幻,连载',
                  wordCount: '120万字',
                  latestChapterTitle: '最新章节验收',
                  coverUrl: 'https://covers.test/missing.png',
                  intro: '<p>这是简介。用于检查真实书源常见 HTML 简介可以转为干净的文字。</p>',
                }));
        await route.fulfill({
          contentType: 'text/event-stream',
          body: `data: ${JSON.stringify({ data, lastIndex: more ? 8 : 5 })}\n\nevent: end\ndata: ${JSON.stringify({ lastIndex: more ? 8 : 5, isEnd: last })}\n\n`,
        });
      });
      await page.goto('/reader');
      const trigger = page.getByRole('button', { name: '添加书籍', exact: true });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: '添加书籍', exact: true });
      const input = dialog.getByRole('textbox', { name: '书名或作者' });
      await expect(dialog.getByRole('heading', { name: '下一本好书，从这里开始' })).toBeVisible();
      expect((await dialog.boundingBox())!.height).toBeLessThan(550);
      expect((await input.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const styling = await input.evaluate((element) => {
        const frame = getComputedStyle(element.parentElement!);
        return {
          border: getComputedStyle(element).borderTopWidth,
          frameRadius: frame.borderRadius,
          themeRadius: frame.getPropertyValue('--radius-control').trim(),
        };
      });
      expect(styling.border).toBe('0px');
      expect(styling.frameRadius).toBe(styling.themeRadius);
      await page.screenshot({ path: testInfo.outputPath('import-idle.png') });
      await input.fill('测试小说');
      await dialog.getByRole('button', { name: '搜索', exact: true }).click();
      await expect(dialog.getByRole('status')).toContainText('正在搜索书源');
      await page.screenshot({ path: testInfo.outputPath('import-loading.png') });
      releaseSearch();
      await expect(dialog.getByRole('heading', { name: '没有找到相关书籍' })).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath('import-empty.png') });
      state = 'error';
      await dialog.getByRole('button', { name: '搜索', exact: true }).click();
      await expect(dialog.getByRole('alert')).toContainText('503');
      expect((await dialog.boundingBox())!.height).toBeLessThan(500);
      await page.screenshot({ path: testInfo.outputPath('import-error.png') });
      state = 'ready';
      await dialog.getByRole('button', { name: '重试搜索' }).click();
      await expect(dialog.getByRole('button', { name: '加入书架' })).toHaveCount(12);
      const firstResult = dialog.locator('article').first();
      await expect(firstResult).toContainText('玄幻');
      await expect(firstResult).toContainText('120万字');
      await expect(firstResult).toContainText('最新章节验收');
      await firstResult.locator('summary').click();
      await expect(firstResult.locator('details')).toHaveAttribute('open', '');
      await firstResult.locator('summary').press('Enter');
      await expect(firstResult.locator('details')).not.toHaveAttribute('open', '');
      await dialog.getByRole('button', { name: '加入书架' }).first().click();
      await expect(dialog.getByRole('button', { name: '已在书架' })).toBeDisabled();
      expect(
        await dialog
          .getByRole('region', { name: '在线搜索结果' })
          .evaluate((element) => element.scrollHeight > element.clientHeight),
      ).toBe(true);
      await page.screenshot({ path: testInfo.outputPath('import-results.png') });
      await dialog.locator('[data-scroll-pagination="搜索结果"]').scrollIntoViewIfNeeded();
      await expect(dialog.getByRole('alert')).toContainText('书源搜索失败');
      await dialog.getByRole('button', { name: '重试搜索' }).click();
      await expect(dialog.getByRole('heading', { name: '分页新增书', exact: true })).toHaveCount(1);
      await dialog.locator('[data-scroll-pagination="搜索结果"]').scrollIntoViewIfNeeded();
      await expect(dialog.getByRole('heading', { name: '分页最后书', exact: true })).toHaveCount(1);
      await expect(dialog.locator('[data-scroll-pagination="搜索结果"]')).toContainText(
        '已全部加载',
      );
      await expect(dialog.getByRole('button', { name: '加载更多' })).toHaveCount(0);
      await page
        .locator('input[type="file"]')
        .setInputFiles({ name: '空文件.txt', mimeType: 'text/plain', buffer: Buffer.from('') });
      await expect(dialog.getByRole('alert')).toContainText('没有可阅读的文字');
      await dialog.getByRole('button', { name: '关闭添加书籍' }).click();
      await expect(trigger).toBeFocused();
      await trigger.click();
      await expect(dialog.getByRole('alert')).toHaveCount(0);
      await input.fill('输入草稿');
      await dialog.press('Escape');
      await expect(trigger).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
