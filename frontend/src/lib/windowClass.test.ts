import { describe, expect, it } from 'vitest';
import { horizontalPadding, windowClassFromWidth } from './windowClass';

describe('windowClass', () => {
    it('maps constitution breakpoints', () => {
        expect(windowClassFromWidth(390)).toBe('compact');
        expect(windowClassFromWidth(599)).toBe('compact');
        expect(windowClassFromWidth(600)).toBe('medium');
        expect(windowClassFromWidth(768)).toBe('medium');
        expect(windowClassFromWidth(839)).toBe('medium');
        expect(windowClassFromWidth(840)).toBe('expanded');
        expect(horizontalPadding('compact')).toBe(16);
        expect(horizontalPadding('medium')).toBe(24);
    });
});
