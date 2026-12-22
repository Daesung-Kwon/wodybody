import { describe, expect, it } from 'vitest';
import { attendanceCsvToTsv, neutralizeCsvCell } from './hostCsv';
import { containsForbiddenDecorators, hostCopyValues } from './hostCopy';

describe('hostCsv', () => {
    it('joins attendance rows with RFC 4180 commas and neutralizes formula prefixes', () => {
        expect(neutralizeCsvCell('=CMD()')).toBe("'=CMD()");
        expect(neutralizeCsvCell('+1')).toBe("'+1");
        expect(neutralizeCsvCell('-하늘')).toBe("'-하늘");
        expect(neutralizeCsvCell('@x')).toBe("'@x");
        const csv = attendanceCsvToTsv(
            ['닉네임', '트랙'],
            [
                ['하늘,별', '맨몸'],
                ['=1+1', '참여'],
            ],
        );
        expect(csv).toBe('닉네임,트랙\n"하늘,별",맨몸\n\'=1+1,참여');
        expect(csv.includes('·')).toBe(false);
        expect(csv.includes('→')).toBe(false);
    });

    it('keeps host copy free of middle dots and arrows', () => {
        for (const value of hostCopyValues()) {
            expect(containsForbiddenDecorators(value)).toBe(false);
        }
    });
});
