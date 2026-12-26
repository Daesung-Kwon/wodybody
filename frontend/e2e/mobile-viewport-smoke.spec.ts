import playwright from '@playwright/test';
import type { Page } from '@playwright/test';
import { mockAppShellApi, seedMemberSession } from './app-shell-fixtures';

const { expect, test } = playwright;

const VIEWPORTS = [
    { name: '390x844', width: 390, height: 844 },
    { name: '375x553', width: 375, height: 553 },
] as const;

const AUTH_SCREENS = [
    { path: '/today', ready: '운동 시작하기', cta: '운동 시작하기' },
    { path: '/history', ready: '최근 기록', cta: '최신순' },
    { path: '/preferences', ready: '선호도 설정', cta: '저장' },
    { path: '/library', ready: '라이브러리', cta: 'WOD 등록' },
] as const;

async function assertNoHorizontalOverflow(page: Page) {
    const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        bodyScrollWidth: document.body.scrollWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

async function assertNotOccluded(page: Page, locatorName: string, role: 'button' | 'heading' = 'button') {
    const target = role === 'button'
        ? page.getByRole('button', { name: locatorName }).first()
        : page.getByRole('heading', { name: locatorName }).first();
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    expect(box, `${locatorName} bounding box`).toBeTruthy();
    const sample = await page.evaluate(({ x, y, w, h }) => {
        const cx = x + w / 2;
        const cy = y + Math.min(h / 2, h - 2);
        const hit = document.elementFromPoint(cx, cy);
        return {
            cx,
            cy,
            tag: hit?.tagName ?? null,
            text: (hit?.textContent ?? '').slice(0, 40),
        };
    }, { x: box!.x, y: box!.y, w: box!.width, h: box!.height });
    const handle = await target.elementHandle();
    const contains = await page.evaluate(
        ({ el, x, y }) => {
            const hit = document.elementFromPoint(x, y);
            return Boolean(el && hit && (el === hit || el.contains(hit)));
        },
        { el: handle, x: sample.cx, y: sample.cy },
    );
    expect(contains, `${locatorName} occluded by ${sample.tag} ${sample.text}`).toBe(true);
}

async function assertBottomNavClear(page: Page, ctaName: string) {
    const nav = page.getByRole('navigation', { name: '주요 메뉴' });
    await expect(nav).toBeVisible();
    const navBox = await nav.boundingBox();
    expect(navBox).toBeTruthy();
    const cta = page.getByRole('button', { name: ctaName }).first();
    await cta.scrollIntoViewIfNeeded();
    const ctaBox = await cta.boundingBox();
    expect(ctaBox).toBeTruthy();
    expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
    await assertNotOccluded(page, ctaName);

    const lastAction = page.locator('.wb-route button').last();
    if (await lastAction.count()) {
        await lastAction.evaluate((el) => {
            el.scrollIntoView({ block: 'center', inline: 'nearest' });
        });
        const lastBox = await lastAction.boundingBox();
        const navAfter = await nav.boundingBox();
        expect(lastBox).toBeTruthy();
        expect(navAfter).toBeTruthy();
        expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(navAfter!.y + 1);
        const handle = await lastAction.elementHandle();
        const visible = await page.evaluate(
            ({ el, navTop }) => {
                if (!el) return false;
                const rect = el.getBoundingClientRect();
                const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, rect.height - 2));
                return Boolean(hit && (el === hit || el.contains(hit)) && rect.bottom <= navTop + 1);
            },
            { el: handle, navTop: navAfter!.y },
        );
        expect(visible, 'last content action occluded by bottom nav').toBe(true);
    }
}

test.describe('mobile viewport smoke 390x844 and 375x553', () => {
    for (const viewport of VIEWPORTS) {
        for (const screen of AUTH_SCREENS) {
            test(`${screen.path} ${viewport.name} overflow and CTA`, async ({ page }) => {
                await page.setViewportSize({ width: viewport.width, height: viewport.height });
                await seedMemberSession(page);
                await mockAppShellApi(page);
                await page.goto(screen.path);
                await expect(page.getByText(screen.ready).first()).toBeVisible();
                await assertNoHorizontalOverflow(page);
                await assertBottomNavClear(page, screen.cta);
            });
        }

        test(`/ ${viewport.name} public landing overflow`, async ({ page }) => {
            await page.setViewportSize({ width: viewport.width, height: viewport.height });
            await page.addInitScript(() => {
                window.localStorage.setItem('wb-lang', 'ko');
            });
            await page.goto('/');
            await expect(page.getByRole('heading', { name: '오늘의 WOD' })).toBeVisible();
            await assertNoHorizontalOverflow(page);
            await assertNotOccluded(page, '오늘 WOD 시작하기');
        });
    }
});
