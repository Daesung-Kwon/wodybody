/** 헌법 ⑭ 창 너비 등급. compact <600, medium 600–839, expanded ≥840. */

export type WindowClass = 'compact' | 'medium' | 'expanded';

export function windowClassFromWidth(width: number): WindowClass {
    if (width < 600) return 'compact';
    if (width < 840) return 'medium';
    return 'expanded';
}

export function horizontalPadding(windowClass: WindowClass): number {
    return windowClass === 'compact' ? 16 : 24;
}
