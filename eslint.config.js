// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  { ignores: ['dist/**', '.angular/**'] },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'ss',
          style: 'camelCase',
        },
      ],
      // Elements are ss-kebab-case. Attribute components (button[ssButton]) keep native
      // <button>/<a> semantics and are ssCamelCase.
      '@angular-eslint/component-selector': [
        'error',
        [
          { type: 'element', prefix: 'ss', style: 'kebab-case' },
          { type: 'attribute', prefix: 'ss', style: 'camelCase' },
        ],
      ],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      'no-console': ['error', { allow: ['error', 'warn'] }],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // Icon buttons and the new card get their accessible name from a required input.
      '@angular-eslint/template/elements-content': [
        'error',
        { allowList: ['ssIconButton', 'ssNewCard', 'aria-label'] },
      ],
      '@angular-eslint/template/prefer-control-flow': 'error',
      '@angular-eslint/template/prefer-self-closing-tags': 'error',
    },
  },
]);
