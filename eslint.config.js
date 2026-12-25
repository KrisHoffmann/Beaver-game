import js from '@eslint/js'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'plans', 'android', 'ios', '.claude'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['scripts/**'], languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly' } } },
  { rules: { 'max-lines': ['error', { max: 300 }] } },
  {
    // The simulation must stay pure: no engine, no browser, no hidden clock or randomness.
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: ['three'], patterns: ['**/world/*', '**/models/*', '**/ui/*', '**/game/*'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'performance'],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Pass `now` in as an argument.' },
        { object: 'Math', property: 'random', message: 'Pass a seeded random function in.' },
      ],
    },
  },
)
