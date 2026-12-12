import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'docs', 'test-results', 'playwright-report', 'blob-report']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite(),
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
  },
  {
    // 플랫폼 API는 src/platform 안에서만 직접 부른다(PI 1장 P-1). 나머지는 usePlatform()을 쓴다.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/platform/**'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...['vibrate', 'storage', 'wakeLock'].map((property) => ({
          object: 'navigator',
          property,
          message: 'src/platform 밖에서는 usePlatform()의 포트를 쓰세요(PI P-1).',
        })),
      ],
    },
  },
  {
    files: ['src/ui/components/ui/**/*.{ts,tsx}'],
    rules: {
      // shadcn/ui 생성 컴포넌트는 variants 등을 함께 export한다.
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    // 차트 색은 CSS 변수 문자열로만 넘긴다 (T9 5.5.6절)
    files: ['src/ui/charts/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/#[0-9a-fA-F]{3,8}\\b|hsl\\(var\\(|rgba?\\(|oklch\\(/]',
          message: '차트 색은 var(--chart-1)처럼 CSS 변수로만 쓴다 (T9 5.5.6절).',
        },
        {
          selector:
            'TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b|hsl\\(var\\(|rgba?\\(|oklch\\(/]',
          message: '차트 색은 var(--chart-1)처럼 CSS 변수로만 쓴다 (T9 5.5.6절).',
        },
      ],
    },
  },
  {
    // Playwright 테스트는 Node에서 돈다. fixture의 use()는 React 훅이 아니다.
    files: ['e2e/**/*.ts', 'scripts/ui-audit/**/*.ts', 'playwright.config.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      'react-hooks/rules-of-hooks': 'off',
      'react-refresh/only-export-components': 'off',
    },
  },
  prettier,
]);
