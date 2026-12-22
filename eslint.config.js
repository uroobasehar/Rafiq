// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    rules: {
      // TypeScript already validates namespace members (and understands re-exported enums).
      'import/namespace': 'off',
      'import/no-named-as-default-member': 'off',
    },
  },
  {
    // jest.mock factories must use require().
    files: ['__tests__/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    ignores: ['dist/*', 'android/*', 'ios/*', 'coverage/*', 'scripts/content/*.src.mjs'],
  },
]);
