<img src="/Gen Types Logo.png" style="height: 70px; margin: 0px; border-radius: 12px;" />

# Strapi Plugin Gen Types

Generate types for the different collections, single types & components found in your application.

![Screenshot of Gen Types UI in Strapi Admin Panel](/screenshot.jpeg)

> This plugin is still in development. Please use with caution.

> This plugin will not run in production. It is only meant to be used in development.

## Installation

```bash
yarn add strapi-plugin-gen-types
```

```bash
npm install strapi-plugin-gen-types
```

## Configuration

You can configure the plugin by updating the `config/plugins.ts` file in your Strapi project.

The following options are available:

- `outputLocation` - The location where the types will be generated. Default: `src/genTypes`
- `singleFile` - Whether to generate a single file for all types or separate files for each collection. Default: `false`
- `include` - Glob patterns to include content types/components. Matches `api::<api>.<contentType>` (e.g. `api::blog.post`) and `component::<category>.<name>`
- `exclude` - Glob patterns to exclude content types/components. Same format as `include`
- `clearOutput` - Remove the output file/folder before generating types. Default: `false`. For safety, the plugin refuses to clear the project root, `src`, `src/api`, `src/components`, `config`, `public` or `database`.
- `extendTypes` - Add custom properties to built-in types. Accepts an object with keys: `User`, `Role`, `Media`, `MediaFormat`, `FindOne`, `FindMany`. Values should be TypeScript property definitions as strings.
- `prettier.singleQuote` - Use single quotes in generated `import` statements. Default: `true`

All generated imports are type-only (`import type { ... }`), so the output works with `verbatimModuleSyntax` and `isolatedModules`.

The boolean and list options can also be set with environment variables:

| Variable                    | Option                 | Example                           |
| --------------------------- | ---------------------- | --------------------------------- |
| `GEN_TYPES_OUTPUT_LOCATION` | `outputLocation`       | `types/strapi`                    |
| `GEN_TYPES_SINGLE_FILE`     | `singleFile`           | `true`                            |
| `GEN_TYPES_CLEAR_OUTPUT`    | `clearOutput`          | `true`                            |
| `GEN_TYPES_INCLUDE`         | `include`              | `api::blog.*,component::shared.*` |
| `GEN_TYPES_EXCLUDE`         | `exclude`              | `api::internal.*`                 |
| `GEN_TYPES_SINGLE_QUOTE`    | `prettier.singleQuote` | `false`                           |

When a referenced type is excluded, the attribute will be typed as `any` and no import is generated.
Core Strapi types (`User`, `Role`) are always kept unless you explicitly exclude their UIDs.

```typescript
// config/plugins.ts
export default ({ env }) => ({
  "gen-types": {
    enabled: true,
    config: {
      outputLocation: "myTypes.ts",
      // If this is true, then the outputLocation should be the location to a .ts file
      singleFile: true,
      clearOutput: true,
      include: ["api::blog.*", "component::shared.*"],
      exclude: ["api::internal.*"],
      // Extend built-in types with custom properties
      extendTypes: {
        User: "firstName?: string;\nlastName?: string;\nage?: number;",
        Role: "permissions?: string[];",
        Media: "uploadedBy?: number;",
        FindOne: "requestId?: string;",
        FindMany: "requestId?: string;",
      },
    },
  },
});
```

The plugin will generate types for the content types found in `src/api/*/content-types/*/schema.json` and the components found in `src/components` of your Strapi project.

It will also add a few extra interfaces like `User`, `Role`, `Media` etc.

### Type mapping

| Strapi attribute                                                    | Generated type                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `string`, `text`, `richtext`, `email`, `password`, `uid`            | `string`                                                           |
| `integer`, `biginteger`, `float`, `decimal`                         | `number`                                                           |
| `boolean`                                                           | `boolean`                                                          |
| `date`, `datetime`, `time`                                          | `Date \| string`                                                   |
| `json`                                                              | `Record<string, any>`                                              |
| `blocks`                                                            | `any[]` (compatible with `BlocksContent` from the blocks renderer) |
| `enumeration`                                                       | union of string literals, e.g. `"draft" \| "published"`            |
| `media`                                                             | `Media \| null` / `Media[] \| null`                                |
| `component`                                                         | `SharedSeo \| null` / `SharedSeo[] \| null`                        |
| `dynamiczone`                                                       | `Array<(SharedQuote & { __component: "shared.quote" }) \| ...>`    |
| `relation` (`oneToMany`, `manyToMany`, `manyWay`, `morphMany`, ...) | `Article[] \| null`                                                |
| `relation` (`oneToOne`, `manyToOne`, `oneWay`, ...)                 | `Article \| null`                                                  |

Relations to `plugin::users-permissions.user`, `plugin::users-permissions.role` and `plugin::upload.file` use the built-in `User`, `Role` and `Media` interfaces. Relations to other plugin or admin content types (and to anything excluded by your filters) are typed as `any`.

### Extending Built-in Types

You can add custom properties to the built-in types using the `extendTypes` config option. This is useful when you've added custom fields to your User model or want to add metadata to API responses.

```typescript
// config/plugins.ts
export default ({ env }) => ({
  "gen-types": {
    enabled: true,
    config: {
      extendTypes: {
        // Add custom fields to User interface
        User: `firstName?: string;
  lastName?: string;
  phoneNumber?: string;`,
        // Add custom fields to Role interface
        Role: `permissions?: string[];
  level?: number;`,
        // Add custom metadata to Media interface
        Media: `uploadedBy?: number;
  folder?: string;`,
        // Add custom fields to FindOne/FindMany meta
        FindOne: `requestId?: string;
  timestamp?: Date;`,
        FindMany: `requestId?: string;
  timestamp?: Date;`,
      },
    },
  },
});
```

This will extend the generated interfaces with your custom properties while keeping all the default Strapi fields.

## Dashboard Widget

The plugin adds a convenient dashboard widget to the Strapi admin home page (development only) that displays:

- ✓ Generation status (success/failed/never-run)
- ✓ Last generation timestamp
- ✓ Total types count (APIs + Components)
- ✓ Output location
- ✓ Active filters indicator
- ✓ Extended types indicator

**Quick Actions:**

- 🔄 **Regenerate**: Manually trigger type generation without restarting Strapi
- 👁️ **View Types**: Navigate to the full types viewer page

This widget helps you monitor type generation status during development and quickly regenerate types when you make schema changes.

## Admin UI

The plugin will add a new menu item `Generated Types`. This page will show the generated interfaces.

Access to the page, the widget and the plugin's admin API requires an authenticated admin user with the **"Allow access to the Gen Types interface"** permission (Settings → Roles → Plugins → Gen Types). Super Admins have it by default.

You can expand each interface to see the fields and their types.

Clicking on the copy button will copy the interface to your clipboard.

## License

MIT

## Contributing

I am super new to React. I prefer Nuxt. I am not sure if how I implemented the Admin UI is the best way to do it. I would appreciate any help in improving it. Thanks.

Just fork the repo and create a PR. I will be happy to merge it.
