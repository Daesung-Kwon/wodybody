import playwright from '@playwright/test';
import type { Page } from '@playwright/test';

const { expect, test } = playwright;
import {
    HOST_LONG_NICK,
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
            await assertConstitution(page, viewport.pad, viewport);

            if (viewport.width === 375 && viewport.height === 553) {
                const cta = page.locator('[data-live-cta] button');
                await expect(cta).toBeVisible();
                const box = await cta.boundingBox();
                expect(box).toBeTruthy();
                expect(box!.y + box!.height).toBeLessThanOrEqual(553);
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

            if (viewport.width < 840) {
                await page.getByRole('tab', { name: '주간 현황' }).click();
            }
            const weekNick = page.locator('[data-week-nickname]').filter({ hasText: HOST_LONG_NICK }).first();
            await expect(weekNick).toBeVisible();
            await expect(weekNick).toHaveAttribute('title', HOST_LONG_NICK);
            const nickMetrics = await weekNick.evaluate((el) => {
                const style = getComputedStyle(el);
                return {
                    whiteSpace: style.whiteSpace,
                    overflow: style.overflow,
                    textOverflow: style.textOverflow,
                    height: el.getBoundingClientRect().height,
                    scrollWidth: el.scrollWidth,
                    clientWidth: el.clientWidth,
                };
            });
            expect(nickMetrics.whiteSpace).toBe('nowrap');
            expect(nickMetrics.overflow).toBe('hidden');
            expect(nickMetrics.textOverflow).toBe('ellipsis');
            expect(nickMetrics.height).toBeLessThan(32);
            if (viewport.width === 1280) {
                expect(nickMetrics.scrollWidth).toBeGreaterThan(nickMetrics.clientWidth);
            }
        });
    }
});
