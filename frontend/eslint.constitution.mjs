/**
 * CD-1 헌법 v1.4 ESLint 강제.
 * fontWeight 는 400/600/700 만, backdropFilter blur 는 금지.
 */
import tsParser from '@typescript-eslint/parser';

const ALLOWED = new Set([400, 600, 700, '400', '600', '700']);

function reportWeight(context, node, value) {
    if (value == null) return;
    if (ALLOWED.has(value)) return;
    if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) {
        context.report({
            node,
            message: `fontWeight ${value} is not allowed. Use 400, 600, or 700.`,
        });
        return;
    }
    if (typeof value === 'string' && /^(bold|medium|light|normal|bolder|lighter)$/.test(value)) {
        context.report({
            node,
            message: `fontWeight '${value}' is not allowed. Use 400, 600, or 700.`,
        });
    }
}

function walkWeight(context, node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Literal') {
        reportWeight(context, node, node.value);
        return;
    }
    if (node.type === 'UnaryExpression' && node.operator === '-' && node.argument?.type === 'Literal') {
        reportWeight(context, node, -Number(node.argument.value));
        return;
    }
    if (node.type === 'ConditionalExpression') {
        walkWeight(context, node.consequent);
        walkWeight(context, node.alternate);
        return;
    }
    if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression') {
        walkWeight(context, node.expression);
    }
}

const constitutionPlugin = {
    rules: {
        'font-weight': {
            meta: { type: 'problem', schema: [] },
            create(context) {
                return {
                    Property(node) {
                        const key = node.key;
                        const name = key?.name ?? key?.value;
                        if (name !== 'fontWeight') return;
                        walkWeight(context, node.value);
                    },
                    JSXAttribute(node) {
                        if (node.name?.name !== 'fontWeight') return;
                        if (node.value?.type === 'Literal') {
                            reportWeight(context, node, node.value.value);
                        }
                        if (node.value?.type === 'JSXExpressionContainer') {
                            walkWeight(context, node.value.expression);
                        }
                    },
                };
            },
        },
        'no-backdrop-blur': {
            meta: { type: 'problem', schema: [] },
            create(context) {
                const check = (node, value) => {
                    if (typeof value !== 'string') return;
                    if (value === 'none') return;
                    if (/blur\s*\(/.test(value) || value !== 'none') {
                        context.report({
                            node,
                            message: 'backdropFilter blur is forbidden by constitution v1.4.',
                        });
                    }
                };
                return {
                    Property(node) {
                        const name = node.key?.name ?? node.key?.value;
                        if (name !== 'backdropFilter' && name !== 'WebkitBackdropFilter') return;
                        if (node.value?.type === 'Literal') check(node, node.value.value);
                    },
                };
            },
        },
    },
};

export default [
    {
        files: ['src/**/*.{ts,tsx}'],
        ignores: ['src/**/*.test.{ts,tsx}'],
        languageOptions: {
            parser: tsParser,
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        linterOptions: { reportUnusedDisableDirectives: false },
        plugins: {
            constitution: constitutionPlugin,
            'react-hooks': {
                rules: {
                    'exhaustive-deps': { create: () => ({}) },
                },
            },
        },
        rules: {
            'constitution/font-weight': 'error',
            'constitution/no-backdrop-blur': 'error',
        },
    },
];
