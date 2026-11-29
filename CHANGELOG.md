# Changelog

## v0.0.17

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.16...v0.0.17)

### 🚀 Enhancements

- Generate type-only imports for verbatimModuleSyntax support ([10cc243](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/10cc243))
- Add auto-generated file header, opt-in index.ts and input types ([23e2fec](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/23e2fec))
- Add strapi-gen-types CLI with --check mode for CI ([1b2f2c4](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/1b2f2c4))

### 🩹 Fixes

- Standardize quote style in commitlint configuration ([3bd5961](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/3bd5961))
- Make conditional filed in strapi optional in generated TS files ([af92054](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/af92054))
- Make conditional filed in strapi optional in generated TS files ([4164397](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/4164397))
- Make conditional filed in strapi optional in generated TS files ([a73f1d9](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/a73f1d9))
- **security:** Require admin auth and plugin permission on admin routes ([9ba2bdb](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/9ba2bdb))
- Correct type generation for real-world schemas ([f36c1a1](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/f36c1a1))
- **config:** Only reject config values that would break generation ([465dc78](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/465dc78))

### 📖 Documentation

- Document type mapping, env vars, UID format and admin permissions ([6a4e816](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/6a4e816))
- Document input types, index file and CLI ([a78840f](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/a78840f))

### ✅ Tests

- Cover attribute mapping, filters, config, routes and compile generated output ([ee8af7c](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/ee8af7c))
- Cover header, index file, input types and CLI ([0ef39a8](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/0ef39a8))

### 🤖 CI

- Run format, type-check, tests, build and verify on pull requests ([58d3fec](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/58d3fec))
- Update actions/checkout and actions/setup-node to v7 ([87eadc8](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/87eadc8))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](https://github.com/BayBreezy))
- Youning <mqssong@foxmail.com>
- Alyssenko ([@AlexandrLyssenko](https://github.com/AlexandrLyssenko))

## v0.0.16

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.15...v0.0.16)

### 🚀 Enhancements

- Add optional parameter singleQuote to generate files with single/double quotes ([5f04338](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/5f04338))
- Add optional parameter singleQuote to generate files with single/double quotes ([5e6f18b](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/5e6f18b))
- Add optional parameter singleQuote to generate files with single/double quotes ([21e85fb](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/21e85fb))
- Add include/exclude options for content type generation and update service logic ([33140cf](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/33140cf))
- Add clearOutput option to remove output files before type generation ([a674ef2](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/a674ef2))
- Add lint-staged configuration and pre-commit hook for automatic formatting ([1b14512](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/1b14512))
- Add commitlint configuration for standardized commit messages ([0703789](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/0703789))
- Add extendTypes option to allow custom properties in generated types ([41c262e](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/41c262e))
- Add dashboard widget for type generation status and actions ([f5df8d9](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/f5df8d9))

### 🩹 Fixes

- Reorder parameters in generateInterfaces function for clarity ([feb6cee](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/feb6cee))
- **release:** Add unit and TypeScript tests to release script ([ede7109](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/ede7109))

### 💅 Refactors

- Remove unused contentTypes, middlewares, and policies exports ([4993382](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/4993382))
- Reorder log statements for improved clarity in plugin registration ([d87a514](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/d87a514))
- Remove unused auth property from route configuration ([d161d90](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/d161d90))
- Enhance interface generation by consolidating declared models and filtering unresolved imports ([1b6a0f8](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/1b6a0f8))
- Restructure route configuration to include admin type and improve organization ([e22c9dd](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/e22c9dd))
- Avoid self-imports in generated TypeScript interfaces ([4b5646b](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/4b5646b))

### 🏡 Chore

- Remove log statement ([2b81a97](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/2b81a97))
- Update dependencies and devDependencies; fix homepage duplication in package.json ([2d6a28c](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/2d6a28c))
- **test:** Add unit tests for gen-types service and configure Jest ([cf23a98](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/cf23a98))
- Add issue and pull request templates for better contribution guidelines ([e247339](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/e247339))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](https://github.com/BayBreezy))
- Alyssenko ([@AlexandrLyssenko](https://github.com/AlexandrLyssenko))

## v0.0.15

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.14...v0.0.15)

### 🩹 Fixes

- Update how component types were being imported and named. closes #55 ([#55](https://github.com/BayBreezy/strapi-plugin-gen-types/issues/55))

### 🏡 Chore

- **deps-dev:** Bump @strapi/strapi from 5.5.0 to 5.5.1 ([4451194](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/4451194))
- **deps-dev:** Bump @strapi/typescript-utils from 5.5.0 to 5.5.1 ([a092c4d](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/a092c4d))
- **deps-dev:** Bump @strapi/sdk-plugin from 5.2.7 to 5.2.8 ([f0a312f](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/f0a312f))
- Bump deps ([11f67a8](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/11f67a8))
- Bump deps ([93d36f6](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/93d36f6))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.14

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.13...v0.0.14)

### 🏡 Chore

- Bump deps ([b094a75](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/b094a75))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.13

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.12...v0.0.13)

### 🏡 Chore

- **release:** V0.0.12 ([32e0780](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/32e0780))
- Bump deps ([05b96da](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/05b96da))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.12

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.11...v0.0.12)

### 🏡 Chore

- Bump deps ([157a664](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/157a664))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.11

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.10...v0.0.11)

### 🩹 Fixes

- Use component file names for interface generation ([2fdeca2](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/2fdeca2))

### 🏡 Chore

- **release:** V0.0.10 ([ba2093a](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/ba2093a))
- Bump deps ([a0bdbc3](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/a0bdbc3))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))
- Mateus Sachetti <mateus.sachetti@gmail.com>

## v0.0.10

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.9...v0.0.10)

### 🏡 Chore

- Bump deps ([b004532](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/b004532))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.9

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.8...v0.0.9)

### 🏡 Chore

- **deps-dev:** Bump @strapi/typescript-utils from 5.0.6 to 5.1.0 ([6a037f5](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/6a037f5))
- **deps-dev:** Bump @strapi/strapi from 5.0.6 to 5.1.0 ([ff3b24a](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/ff3b24a))
- Bump deps ([cfc6c0d](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/cfc6c0d))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.8

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.7...v0.0.8)

### 🏡 Chore

- Create FUNDING.yml ([2c3193c](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/2c3193c))
- Update FUNDING.yml ([aebfb5a](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/aebfb5a))
- **deps-dev:** Bump @strapi/typescript-utils from 5.0.1 to 5.0.3 ([2d410e6](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/2d410e6))
- **deps-dev:** Bump @types/react from 18.3.10 to 18.3.11 ([1abfa04](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/1abfa04))
- **deps-dev:** Bump @strapi/strapi from 5.0.1 to 5.0.3 ([196476f](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/196476f))
- **deps-dev:** Bump @strapi/strapi from 5.0.3 to 5.0.6 ([08666fc](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/08666fc))
- **deps-dev:** Bump @strapi/sdk-plugin from 5.2.6 to 5.2.7 ([75b7ba3](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/75b7ba3))
- **deps-dev:** Bump react-router-dom from 6.26.2 to 6.27.0 ([3c16aca](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/3c16aca))
- **deps-dev:** Bump typescript from 5.6.2 to 5.6.3 ([e33fe23](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/e33fe23))
- Bump deps ([7bd171f](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/7bd171f))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.7

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.6...v0.0.7)

### 🩹 Fixes

- Remove `strapi-plugin` from the start of the plugin name. ([b980fad](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/b980fad))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.6

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.5...v0.0.6)

### 📖 Documentation

- **readme:** Add screenshot to readme ([ac7590e](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/ac7590e))
- **admin ui:** Replace pre tag with React Syntax Highlighter component ([f17c909](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/f17c909))

### 🏡 Chore

- Add homepage to pkg.json file ([8a0d266](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/8a0d266))
- Add dependabot.yml ([34bdc85](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/34bdc85))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.5

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.4...v0.0.5)

### 🏡 Chore

- Ensure that output path exist in new projects ([f4f53ae](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/f4f53ae))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.4

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.3...v0.0.4)

### 🏡 Chore

- Add permission for plugin ([92807fb](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/92807fb))
- Change the way the useNotification is imported & open first record by default ([c0cfde0](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/c0cfde0))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.3

[compare changes](https://github.com/BayBreezy/strapi-plugin-gen-types/compare/v0.0.2...v0.0.3)

### 🩹 Fixes

- **service:** Ensure that the api folder and component folder exist before checking the files in them ([917a25b](https://github.com/BayBreezy/strapi-plugin-gen-types/commit/917a25b))

### ❤️ Contributors

- Behon Baker ([@BayBreezy](http://github.com/BayBreezy))

## v0.0.2
