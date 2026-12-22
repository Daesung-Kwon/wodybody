import { describe, expect, it } from 'vitest';
import { attendanceCsvToTsv, neutralizeCsvCell } from './hostCsv';
import { containsForbiddenDecorators, hostCopyValues } from './hostCopy';

describe('hostCsv', () => {
    it('joins attendance rows with tabs and neutralizes formula prefixes', () => {
        expect(neutralizeCsvCell('=CMD()')).toBe("'=CMD()");
        expect(neutralizeCsvCell('+1')).toBe("'+1");
        expect(neutralizeCsvCell('-하늘')).toBe("'-하늘");
        expect(neutralizeCsvCell('@x')).toBe("'@x");
        const tsv = attendanceCsvToTsv(
            ['닉네임', '12/22'],
            [
                ['하늘', '완주'],
                ['=1+1', '참여'],
            ],
        );
        expect(tsv).toBe("닉네임\t12/22\n하늘\t완주\n'=1+1\t참여");
        expect(tsv.includes('·')).toBe(false);
        expect(tsv.includes('→')).toBe(false);
    });

    it('keeps host copy free of middle dots and arrows', () => {
        for (const value of hostCopyValues()) {
            expect(containsForbiddenDecorators(value)).toBe(false);
        }
    });
});
