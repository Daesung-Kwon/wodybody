import playwright from '@playwright/test';
import type { Page } from '@playwright/test';

const { expect, test } = playwright;
import {
    ROOM_CODE,
    mockPlanAApi,
    seedHostKey,
    seedMemberSession,
} from './plan-a-fixtures';

const VIEWPORTS = [
    { name: '390x844', width: 390, height: 844, pad: 16 },
    { name: '375x553', width: 375, height: 553, pad: 16 },
    { name: '744x1024', width: 744, height: 1024, pad: 24 },
    { name: '1280x800', width: 1280, height: 800, pad: 24 },
] as const;

async function assertConstitution(page: Page, pad: number, viewport: { width: number; height: number }) {
    const metrics = await page.evaluate(() => {
        const body = document.querySelector('[data-plan-a-body]') as HTMLElement | null;
        const style = body ? getComputedStyle(body) : null;
        const forbidden: string[] = [];
        const badWeights: Array<{ text: string; weight: string }> = [];
        const badDecor: string[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
            const text = node.textContent ?? '';
            if (text.includes('·') || text.includes('→') || text.includes('↗')) {
                forbidden.push(text.trim());
            }
            const parent = node.parentElement;
            if (parent && text.trim()) {
                const visible = parent.getClientRects().length > 0;
                if (visible) {
                    const weight = getComputedStyle(parent).fontWeight;
                    const normalized = weight === 'normal' ? 400 : weight === 'bold' ? 700 : Number(weight);
                    if (![400, 600, 700].includes(normalized)) {
                        badWeights.push({ text: text.trim().slice(0, 40), weight });
                    }
                    if (getComputedStyle(parent).wordBreak !== 'keep-all' && /[가-힣]/.test(text)) {
                        badDecor.push(text.trim().slice(0, 40));
                    }
                }
            }
            node = walker.nextNode();
        }

        const shadowed: string[] = [];
        const blurred: string[] = [];
        for (const el of Array.from(document.querySelectorAll('body *'))) {
            const cs = getComputedStyle(el);
            if (cs.boxShadow && cs.boxShadow !== 'none') shadowed.push(el.tagName);
            const backdrop = cs.backdropFilter || (cs as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter;
            if (backdrop && backdrop !== 'none') blurred.push(el.tagName);
        }

        return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            padLeft: style ? Number.parseFloat(style.paddingLeft) : null,
            padRight: style ? Number.parseFloat(style.paddingRight) : null,
            forbidden,
            badWeights,
            badDecor,
            shadowed,
            blurred,
            canvas: getComputedStyle(document.body).backgroundColor,
        };
    });

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.padLeft).toBe(pad);
    expect(metrics.padRight).toBe(pad);
    expect(metrics.forbidden, `forbidden copy: ${metrics.forbidden.join(' | ')}`).toEqual([]);
    expect(metrics.badWeights, JSON.stringify(metrics.badWeights)).toEqual([]);
    expect(metrics.shadowed, `box-shadow on ${metrics.shadowed.join(',')}`).toEqual([]);
    expect(metrics.blurred, `backdrop-filter on ${metrics.blurred.join(',')}`).toEqual([]);
    expect(metrics.canvas === 'rgb(0, 0, 0)' || metrics.canvas === '#000000').toBeTruthy();

    if (viewport.width >= 840) {
        const layout = page.locator('[data-plan-a-layout="expanded"]');
        await expect(layout).toBeVisible();
        const main = page.locator('[data-plan-a-main]');
        const side = page.locator('[data-plan-a-side]');
        await expect(main).toBeVisible();
        await expect(side).toBeVisible();
        const mainBox = await main.boundingBox();
        const sideBox = await side.boundingBox();
        expect(mainBox).toBeTruthy();
        expect(sideBox).toBeTruthy();
        expect(sideBox!.x).toBeGreaterThan(mainBox!.x + mainBox!.width - 2);
        expect(mainBox!.width).toBeGreaterThan(sideBox!.width);
    }
}

test.describe('Plan A CD-1 4-viewport smoke', () => {
    for (const viewport of VIEWPORTS) {
        test(`/host/new ${viewport.name}`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            await mockPlanAApi(page);
            await page.goto('/host/new');
            await expect(page.locator('[data-host-create]')).toBeVisible();
            await expect(page.getByRole('button', { name: '고정 링크 만들기' })).toBeVisible();
            await assertConstitution(page, viewport.pad, viewport);
        });

        test(`/r/${ROOM_CODE} ${viewport.name}`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            await seedMemberSession(page);
            await mockPlanAApi(page, { room: 'ok' });
            await page.goto(`/r/${ROOM_CODE}`);
            await expect(page.locator('[data-live-room]')).toBeVisible();
            await expect(page.getByRole('heading', { name: /아침 6시/ })).toBeVisible();
            await expect(page.getByRole('button', { name: '완주 기록하기' })).toBeVisible();
            await expect(page.locator('[data-avatar-grid]')).toBeVisible();
            await expect(page.locator('[data-avatar-me]')).toBeVisible();
            const liveCta = page.locator('[data-live-cta] button');
            const liveCtaColors = await liveCta.evaluate((el) => {
                const style = getComputedStyle(el);
                return { bg: style.backgroundColor, color: style.color, opacity: style.opacity };
            });
            expect(liveCtaColors.bg).toBe('rgb(56, 189, 248)');
            expect(liveCtaColors.color).toBe('rgb(0, 0, 0)');
            expect(liveCtaColors.opacity).toBe('1');
            await assertConstitution(page, viewport.pad, viewport);

            if (viewport.width < 840) {
                await expect(page.getByText('함께하는 멤버')).toBeVisible();
                await expect(page.locator('[data-today-complete]')).toBeVisible();
                await expect(page.getByText('누적 참여')).toBeVisible();
                await expect(page.getByText('누적 완주')).toBeVisible();
                await expect(page.getByText('1,284')).toBeVisible();
                await expect(page.getByText('1,097')).toBeVisible();
                const counts = page.locator('[data-live-counts]');
                const countsText = (await counts.innerText()).replace(/\s+/g, ' ');
                expect(countsText).toContain('누적 참여 1,284');
                expect(countsText).toContain('누적 완주 1,097');
                expect(countsText.includes('·')).toBeFalsy();
                const card = await counts.evaluate((el) => {
                    const style = getComputedStyle(el);
                    return { radius: style.borderRadius, border: style.borderTopWidth };
                });
                expect(card.radius).toBe('12px');
                expect(card.border).toBe('1px');
            }

            if (viewport.width < 600) {
                const expressions = await page.locator('[data-avatar-expression]').evaluateAll((nodes) =>
                    nodes.map((node) => node.getAttribute('data-avatar-expression')),
                );
                expect(new Set(expressions.filter(Boolean)).size).toBeGreaterThan(1);
                await expect(page.locator('[data-avatar-scroll-hint]')).toBeVisible();
            }

            if (viewport.width === 390 && viewport.height === 844) {
                const ctaBox = await liveCta.boundingBox();
                const tiles = page.locator('[data-avatar-tile]');
                expect(await tiles.count()).toBeGreaterThanOrEqual(10);
                for (let i = 0; i < 10; i += 1) {
                    const tileBox = await tiles.nth(i).boundingBox();
                    expect(tileBox).toBeTruthy();
                    expect(tileBox!.y + tileBox!.height).toBeLessThanOrEqual(ctaBox!.y + 1);
                }
            }

            if (viewport.width === 375 && viewport.height === 553) {
                const cta = page.locator('[data-live-cta] button');
                await expect(cta).toBeVisible();
                const box = await cta.boundingBox();
                expect(box).toBeTruthy();
                expect(box!.y + box!.height).toBeLessThanOrEqual(553);
                await expect(page.getByText('오늘의 운동')).toBeVisible();
                await expect(page.getByText('함께하는 멤버')).toBeVisible();
                await expect(page.locator('[data-today-complete]')).toHaveText('오늘 완주 12 / 18명');
                await expect(page.locator('[data-exercise-row]')).toHaveCount(3);
                for (const row of await page.locator('[data-exercise-row]').all()) {
                    await expect(row).toBeVisible();
                    const rowBox = await row.boundingBox();
                    expect(rowBox).toBeTruthy();
                    expect(rowBox!.y + rowBox!.height).toBeLessThanOrEqual(553);
                }
                const firstTile = await page.locator('[data-avatar-tile]').first().boundingBox();
                expect(firstTile).toBeTruthy();
                expect(firstTile!.y + firstTile!.height).toBeLessThanOrEqual(box!.y + 1);
            }

            if (viewport.width === 1280 && viewport.height === 800) {
                await expect(page.locator('[data-live-counts-divider]')).toBeVisible();
                await expect(page.getByText('누적 참여')).toBeVisible();
                await expect(page.getByText('누적 완주')).toBeVisible();
                await expect(page.getByText('1,284')).toBeVisible();
                await expect(page.getByText('1,097')).toBeVisible();
                await expect(page.getByText('함께하는 멤버')).toBeVisible();
                await expect(page.locator('[data-today-complete]')).toBeVisible();
                const desktopCta = await liveCta.boundingBox();
                expect(desktopCta).toBeTruthy();
                expect(desktopCta!.width).toBeLessThanOrEqual(440);
                expect(desktopCta!.width).toBeGreaterThan(200);
                const divider = await page.locator('[data-live-counts-divider]').evaluate((el) => {
                    const style = getComputedStyle(el);
                    return { borderTopWidth: style.borderTopWidth, borderTopColor: style.borderTopColor };
                });
                expect(divider.borderTopWidth).toBe('1px');
            }
        });

        test(`/host/rooms/${ROOM_CODE} ${viewport.name}`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            await seedHostKey(page);
            await mockPlanAApi(page, { host: 'ok' });
            await page.goto(`/host/rooms/${ROOM_CODE}`);
            await expect(page.locator('[data-host-attendance]')).toBeVisible();
            await expect(page.getByRole('heading', { name: /아침 6시/ })).toBeVisible();
            await assertConstitution(page, viewport.pad, viewport);
        });
    }
});
