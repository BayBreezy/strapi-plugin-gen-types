/**
 * Config for Gen Types Plugin
 */
export type GenTypesConfig = {
  /**
   * The location where the generated types will be saved
   *
   * @default 'src/genTypes'
   */
  outputLocation: string;
  /**
   * Whether to generate a single file with all types or separate files
   *
   * If this is true, then the value for `outputLocation` will be treated as a file path instead of a directory path
   *
   * @default false
   */
  singleFile: boolean;
  /**
   * Whether to remove the output file/folder before generating types
   *
   * @default false
   */
  clearOutput?: boolean;
  /**
   * Glob patterns to include content types/components for generation
   *
   * Matches against: api::name.name or component::category.name
   */
  include?: string[];
  /**
   * Glob patterns to exclude content types/components for generation
   *
   * Matches against: api::name.name or component::category.name
   */
  exclude?: string[];
  /**
   * Extend built-in types with custom properties
   *
   * @example
   * extendTypes: {
   *   User: 'firstName?: string;\nlastName?: string;',
   *   Role: 'customField?: boolean;'
   * }
   */
  extendTypes?: {
    User?: string;
    Role?: string;
    Media?: string;
    MediaFormat?: string;
    FindOne?: string;
    FindMany?: string;
  };
  /**
   * Also generate `<Name>Input` interfaces describing create/update payloads, where relations
   * are document IDs (or connect/disconnect/set operations) and media fields are file IDs.
   *
   * @default false
   */
  inputTypes?: boolean;
  /**
   * When `singleFile` is false, also write an `index.ts` that re-exports every generated type
   *
   * @default false
   */
  indexFile?: boolean;
  /**
   * Formatting options for generated files
   */
  prettier?: {
    /**
     * Use single quotes instead of double quotes in imports
     *
     * @default true
     */
    singleQuote?: boolean;
  };
};

export default {
  default: ({ env }) => ({
    outputLocation: env("GEN_TYPES_OUTPUT_LOCATION", "src/genTypes"),
    singleFile: env.bool("GEN_TYPES_SINGLE_FILE", false),
    clearOutput: env.bool("GEN_TYPES_CLEAR_OUTPUT", false),
    include: env.array("GEN_TYPES_INCLUDE", []),
    exclude: env.array("GEN_TYPES_EXCLUDE", []),
    extendTypes: {},
    inputTypes: env.bool("GEN_TYPES_INPUT_TYPES", false),
    indexFile: env.bool("GEN_TYPES_INDEX_FILE", false),
    prettier: {
      singleQuote: env.bool("GEN_TYPES_SINGLE_QUOTE", true),
    },
  }),
  validator(config: GenTypesConfig) {
    if (!config.outputLocation || typeof config.outputLocation !== "string") {
      throw new Error("gen-types: `outputLocation` is required and must be a string");
    }
    // Only throw for values that would otherwise crash generation or produce invalid TypeScript.
    for (const key of ["include", "exclude"] as const) {
      const value = config[key];
      if (value != null && !Array.isArray(value) && typeof value !== "string") {
        throw new Error(`gen-types: \`${key}\` must be an array of glob patterns`);
      }
    }
    if (config.extendTypes != null) {
      if (typeof config.extendTypes !== "object") {
        throw new Error("gen-types: `extendTypes` must be an object");
      }
      const allowed = ["User", "Role", "Media", "MediaFormat", "FindOne", "FindMany"];
      for (const [key, value] of Object.entries(config.extendTypes)) {
        if (!allowed.includes(key)) {
          console.warn(
            `[gen-types] Ignoring unknown \`extendTypes\` key "${key}". Allowed: ${allowed.join(", ")}`
          );
        }
        if (value !== undefined && typeof value !== "string") {
          throw new Error(`gen-types: \`extendTypes.${key}\` must be a string of TypeScript properties`);
        }
      }
    }
  },
};
