import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'reference/**', 'public/**', 'playwright-report/**', 'test-results/**', '.npm-cache/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
