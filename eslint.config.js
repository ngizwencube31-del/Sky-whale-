import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      // v1 artefacts kept for reference: browser prototype and pygame sources.
      'web_arcade/**',
      'games/**',
      'scripts/**',
      'configs/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'tests/**/*.mjs', 'vite.config.js', 'eslint.config.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      // Bugs we actually hit or want to prevent.
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      'no-implicit-globals': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'no-shadow': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
      // Style consistency without a formatter dependency.
      'prefer-object-spread': 'error',
      'object-shorthand': ['warn', 'properties'],
      'no-useless-rename': 'error',
      'no-useless-return': 'warn',
    },
  },
  {
    // Test runners report through stdout by design.
    files: ['tests/**/*.mjs'],
    rules: { 'no-console': 'off' },
  },
];
