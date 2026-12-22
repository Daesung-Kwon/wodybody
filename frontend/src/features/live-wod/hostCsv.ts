const CSV_INJECTION_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

export function neutralizeCsvCell(value: string): string {
    const text = value ?? '';
    if (CSV_INJECTION_PREFIXES.includes(text.slice(0, 1))) {
        return `'${text}`;
    }
    return text;
}

/** 출석부 CSV 를 탭 구분 텍스트로 합친다. 수식 주입 문자는 앞에 ' 를 붙인다. */
export function attendanceCsvToTsv(header: string[], rows: string[][]): string {
    const lines = [header, ...rows].map((cols) => cols.map((cell) => neutralizeCsvCell(String(cell ?? ''))).join('\t'));
    return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        /* fall through */
    }
    return false;
}
