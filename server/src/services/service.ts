import type { Core } from "@strapi/strapi";
import { destr } from "destr";
import fs from "fs";
import _ from "lodash";
import picomatch from "picomatch";
import path from "path";
import type { GenTypesConfig } from "../config";
import {
  buildFindManyPayload,
  buildFindOnePayload,
  buildMediaFields,
  buildMediaFormatFields,
  buildRoleFields,
  buildUserFields,
  fileHeader,
  metaFields,
  relationInputTypes,
} from "../genTypes/constants";
import { StrapiAttribute, StrapiSchema } from "../genTypes/types";

type Patterns = string[] | string | undefined;

export type ExtendTypes = GenTypesConfig["extendTypes"];

export type GenerateOptions = {
  /** Also generate `<Name>Input` interfaces for create/update payloads */
  inputTypes?: boolean;
  /** Write an `index.ts` re-exporting every type (multi-file mode only) */
  indexFile?: boolean;
};

type ResolvedType = { type: string; imports: string[] };

/**
 * A schema file discovered on disk, along with the names derived from it.
 */
export type SchemaEntry = {
  kind: "api" | "component";
  /** Strapi UID used for include/exclude matching, e.g. `api::blog.post` or `component::shared.seo` */
  uid: string;
  /** Raw model name, e.g. `post` or `shared.seo` */
  modelName: string;
  /** Name of the generated interface, e.g. `Post` or `SharedSeo` */
  interfaceName: string;
  /** Base name (no extension) of the generated file when not using `singleFile`, e.g. `sharedSeo` */
  fileName: string;
  schema: StrapiSchema;
  file: string;
};

const toInterfaceName = (name: string): string => _.upperFirst(_.camelCase(name));

/**
 * The module (file name without extension) each built-in type lives in when `singleFile` is false.
 */
const builtInModules: Record<string, string> = {
  Media: "media",
  MediaFormat: "media",
  User: "user",
  Role: "role",
  FindOne: "findOnePayload",
  FindMany: "findManyPayload",
  DocumentRef: "relationInput",
  RelationOps: "relationInput",
  SingleRelationInput: "relationInput",
  ManyRelationInput: "relationInput",
};

const relationInputNames = ["DocumentRef", "RelationOps", "SingleRelationInput", "ManyRelationInput"];

const inputName = (name: string) => `${name}Input`;

/**
 * Build `import type` statements, grouping names that come from the same module.
 */
const constructImports = (
  names: string[],
  quote: "'" | '"',
  moduleFor: (name: string) => string = (name) => builtInModules[name] ?? _.camelCase(name)
): string => {
  const byModule = new Map<string, string[]>();
  for (const name of names) {
    const mod = moduleFor(name);
    if (!byModule.has(mod)) byModule.set(mod, []);
    if (!byModule.get(mod)!.includes(name)) byModule.get(mod)!.push(name);
  }
  return Array.from(byModule.entries())
    .map(([mod, list]) => `import type { ${list.join(", ")} } from ${quote}./${mod}${quote};`)
    .join("\n");
};

/**
 * Interfaces that are always emitted by the plugin (not derived from a schema file).
 */
const builtInInterfaces = new Set(["Media", "MediaFormat", "User", "Role", "FindOne", "FindMany"]);
const builtInInputInterfaces = new Set(relationInputNames);

/**
 * Strapi plugin targets that map to one of the built-in interfaces.
 */
const builtInTargets: Record<string, string> = {
  "plugin::users-permissions.user": "User",
  "plugin::users-permissions.role": "Role",
  "plugin::upload.file": "Media",
};

/**
 * Core UIDs are kept even when `include` filters are used, unless they are explicitly excluded.
 */
const coreUids = new Set(Object.keys(builtInTargets));

const arrayRelations = new Set(["oneToMany", "manyToMany", "manyWay", "morphMany", "morphToMany"]);

const normalizePatterns = (patterns?: Patterns): string[] => {
  if (!patterns) return [];
  if (Array.isArray(patterns)) return patterns.filter(Boolean);
  return [patterns].filter(Boolean);
};

const isMatch = (uid: string, patterns: string[]): boolean =>
  patterns.length > 0 && picomatch.isMatch(uid, patterns);

export const matchesFilters = (uid: string, include?: Patterns, exclude?: Patterns): boolean => {
  const includeList = normalizePatterns(include);
  const excludeList = normalizePatterns(exclude);

  if (coreUids.has(uid)) {
    return !isMatch(uid, excludeList);
  }
  if (includeList.length > 0 && !isMatch(uid, includeList)) {
    return false;
  }
  return !isMatch(uid, excludeList);
};

/**
 * Derive the Strapi UID for an API schema file.
 *
 * `src/api/blog/content-types/post/schema.json` -> `api::blog.post`
 * Falls back to `api::<folder>.<folder>` for non-standard layouts.
 */
export const getApiUidFromSchemaFile = (schemaFile: string, apiDir?: string): string => {
  if (apiDir) {
    const parts = path.relative(apiDir, schemaFile).split(path.sep);
    if (parts.length === 4 && parts[1] === "content-types") {
      return `api::${parts[0]}.${parts[2]}`;
    }
  }
  const modelName = path.basename(path.dirname(schemaFile));
  return `api::${modelName}.${modelName}`;
};

export const getComponentUidFromSchemaFile = (schemaFile: string): string => {
  const category = path.basename(path.dirname(schemaFile));
  const name = path.parse(schemaFile).name;
  return `component::${category}.${name}`;
};

/**
 * Refuse to recursively delete anything that looks like the project itself.
 */
const assertSafeToClear = (outPath: string) => {
  const cwd = process.cwd();
  const resolved = path.resolve(outPath);
  const protectedPaths = ["", "src", "src/api", "src/components", "config", "public", "database"].map((p) =>
    path.resolve(cwd, p)
  );
  const isAncestorOfCwd = cwd === resolved || cwd.startsWith(resolved + path.sep);
  if (isAncestorOfCwd || protectedPaths.includes(resolved)) {
    throw new Error(
      `Refusing to clear "${outPath}": it resolves to a protected project directory. Check your gen-types "outputLocation".`
    );
  }
};

// In-memory stats tracker
let generationStats = {
  lastGenerated: undefined as string | undefined,
  status: "never-run" as "success" | "error" | "never-run",
  errorMessage: undefined as string | undefined,
};

const service = ({ strapi }: { strapi: Core.Strapi }) => {
  /**
   * Walk a directory and return a sorted array of `.json` file paths
   */
  const walkDirectory = (dir: string): string[] => {
    let results: string[] = [];
    for (const file of fs.readdirSync(dir).sort()) {
      const filePath = path.resolve(dir, file);
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        results = results.concat(walkDirectory(filePath));
      } else if (file.endsWith(".json")) {
        results.push(filePath);
      }
    }
    return results;
  };

  /**
   * Get the model name from the target string
   *
   * @param target The target string (e.g., 'api::patient.patient')
   * @returns The model name (e.g., 'Patient')
   */
  const getModelNameFromTarget = (target: string): string => toInterfaceName(target.split(".").pop() ?? "");

  /**
   * Resolve the interface name a relation target should point to, or `null` when the target
   * is not something this plugin generates (or is filtered out).
   */
  const resolveTargetName = (target: string, include?: Patterns, exclude?: Patterns): string | null => {
    if (!matchesFilters(target, include, exclude)) return null;
    if (builtInTargets[target]) return builtInTargets[target];
    if (target.startsWith("api::")) return getModelNameFromTarget(target);
    return null;
  };

  const resolveComponentName = (component: string, include?: Patterns, exclude?: Patterns): string | null => {
    if (!matchesFilters(`component::${component}`, include, exclude)) return null;
    return toInterfaceName(component);
  };

  /**
   * Resolve the TypeScript type of a Strapi attribute and the interfaces it references.
   */
  const resolveAttribute = (
    attribute: StrapiAttribute,
    include?: Patterns,
    exclude?: Patterns
  ): { type: string; imports: string[] } => {
    const plain = (type: string) => ({ type, imports: [] as string[] });

    switch (attribute.type) {
      case "string":
      case "text":
      case "email":
      case "password":
      case "richtext":
      case "uid":
        return plain("string");
      case "number":
      case "integer":
      case "biginteger":
      case "float":
      case "decimal":
        return plain("number");
      case "boolean":
        return plain("boolean");
      case "date":
      case "datetime":
      case "time":
        return plain("Date | string");
      case "json":
        return plain("Record<string, any>");
      case "blocks":
        return plain("any[]");
      case "enumeration":
        return plain(
          attribute.enum && attribute.enum.length > 0
            ? attribute.enum.map((val) => JSON.stringify(String(val))).join(" | ")
            : "string"
        );
      case "media":
        return { type: attribute.multiple ? "Media[] | null" : "Media | null", imports: ["Media"] };
      case "component": {
        if (!attribute.component) return plain("any");
        const name = resolveComponentName(attribute.component, include, exclude);
        if (!name) return plain("any");
        return { type: attribute.repeatable ? `${name}[] | null` : `${name} | null`, imports: [name] };
      }
      case "dynamiczone": {
        const components = attribute.components ?? [];
        if (components.length === 0) return plain("any[]");
        const imports: string[] = [];
        const members = components.map((component) => {
          const name = resolveComponentName(component, include, exclude);
          const discriminator = `__component: ${JSON.stringify(component)}`;
          if (!name) return `{ ${discriminator}; [key: string]: any }`;
          if (!imports.includes(name)) imports.push(name);
          return `(${name} & { ${discriminator} })`;
        });
        return { type: `Array<${members.join(" | ")}>`, imports };
      }
      case "relation": {
        if (!attribute.target) return plain("any");
        const name = resolveTargetName(attribute.target, include, exclude);
        if (!name) return plain("any");
        const isArray = !!attribute.relation && arrayRelations.has(attribute.relation);
        return { type: isArray ? `${name}[] | null` : `${name} | null`, imports: [name] };
      }
      default:
        return plain("any");
    }
  };

  /**
   * Resolve the TypeScript type of a Strapi attribute in a create/update payload.
   * Relations become document references, media become file IDs and components use their `*Input` type.
   */
  const resolveInputAttribute = (
    attribute: StrapiAttribute,
    include?: Patterns,
    exclude?: Patterns
  ): ResolvedType => {
    const plain = (type: string) => ({ type, imports: [] as string[] });

    switch (attribute.type) {
      case "media":
        return plain(attribute.multiple ? "number[]" : "number | null");
      case "component": {
        if (!attribute.component) return plain("any");
        const name = resolveComponentName(attribute.component, include, exclude);
        if (!name) return plain("any");
        const input = inputName(name);
        return { type: attribute.repeatable ? `${input}[]` : `${input} | null`, imports: [input] };
      }
      case "dynamiczone": {
        const components = attribute.components ?? [];
        if (components.length === 0) return plain("any[]");
        const imports: string[] = [];
        const members = components.map((component) => {
          const name = resolveComponentName(component, include, exclude);
          const discriminator = `__component: ${JSON.stringify(component)}`;
          if (!name) return `{ ${discriminator}; [key: string]: any }`;
          const input = inputName(name);
          if (!imports.includes(input)) imports.push(input);
          return `(${input} & { ${discriminator} })`;
        });
        return { type: `Array<${members.join(" | ")}>`, imports };
      }
      case "relation": {
        if (!attribute.target) return plain("any");
        const isArray = !!attribute.relation && arrayRelations.has(attribute.relation);
        const name = isArray ? "ManyRelationInput" : "SingleRelationInput";
        return { type: name, imports: [name] };
      }
      default:
        return resolveAttribute(attribute, include, exclude);
    }
  };

  /**
   * Generate a TypeScript type for a Strapi attribute
   */
  const generateTypeForAttribute = (
    attribute: StrapiAttribute,
    include?: Patterns,
    exclude?: Patterns
  ): string => resolveAttribute(attribute, include, exclude).type;

  /**
   * Generate a TypeScript interface from a Strapi schema
   */
  const generateInterfaceFromSchema = (
    modelName: string,
    schema: StrapiSchema,
    isComponent = false,
    include?: Patterns,
    exclude?: Patterns
  ): { interfaceString: string; imports: string[] } => {
    let interfaceString = `export interface ${toInterfaceName(modelName)} {`;
    const imports: string[] = [];

    interfaceString += isComponent ? `\n  id?: number;\n` : metaFields;

    Object.entries(schema.attributes ?? {}).forEach(([key, attribute]) => {
      const { type, imports: attributeImports } = resolveAttribute(attribute, include, exclude);
      const isOptional = !attribute.required || !!attribute.conditions;
      interfaceString += `  ${key}${isOptional ? "?" : ""}: ${type};\n`;
      attributeImports.forEach((name) => {
        if (!imports.includes(name)) imports.push(name);
      });
    });

    interfaceString += "};\n";

    return { interfaceString, imports };
  };

  /**
   * Generate a `<Name>Input` interface describing the create/update payload for a schema.
   * Fields that are required but have a default value are optional here.
   */
  const generateInputInterfaceFromSchema = (
    modelName: string,
    schema: StrapiSchema,
    isComponent = false,
    include?: Patterns,
    exclude?: Patterns
  ): { interfaceString: string; imports: string[] } => {
    let interfaceString = `export interface ${inputName(toInterfaceName(modelName))} {\n`;
    const imports: string[] = [];

    if (isComponent) interfaceString += `  id?: number;\n`;

    Object.entries(schema.attributes ?? {}).forEach(([key, attribute]) => {
      const { type, imports: attributeImports } = resolveInputAttribute(attribute, include, exclude);
      const isOptional = !attribute.required || !!attribute.conditions || attribute.default !== undefined;
      interfaceString += `  ${key}${isOptional ? "?" : ""}: ${type};\n`;
      attributeImports.forEach((name) => {
        if (!imports.includes(name)) imports.push(name);
      });
    });

    interfaceString += "};\n";

    return { interfaceString, imports };
  };

  /**
   * Generate the output interface (and, when enabled, the input interface) for a schema entry.
   */
  const generateEntry = (
    entry: SchemaEntry,
    include?: Patterns,
    exclude?: Patterns,
    options: GenerateOptions = {}
  ) => {
    const isComponent = entry.kind === "component";
    const output = generateInterfaceFromSchema(entry.modelName, entry.schema, isComponent, include, exclude);
    if (!options.inputTypes) return output;
    const input = generateInputInterfaceFromSchema(
      entry.modelName,
      entry.schema,
      isComponent,
      include,
      exclude
    );
    return {
      interfaceString: `${output.interfaceString}\n${input.interfaceString}`,
      imports: _.uniq([...output.imports, ...input.imports]),
      inputString: input.interfaceString,
      outputString: output.interfaceString,
    };
  };

  const readSchema = (file: string): StrapiSchema | null => {
    const schema = destr<StrapiSchema>(fs.readFileSync(file, "utf-8"));
    if (!schema || typeof schema !== "object" || typeof schema.attributes !== "object") {
      strapi.log.warn(`[gen-types] Skipping ${file}: not a valid schema (missing "attributes").`);
      return null;
    }
    return schema;
  };

  /**
   * Discover component and content-type schemas that pass the include/exclude filters.
   * Components are returned first, then content types, each sorted by path.
   */
  const collectSchemas = (
    include?: Patterns,
    exclude?: Patterns,
    options: GenerateOptions = {}
  ): SchemaEntry[] => {
    const apiDir = path.join(process.cwd(), "src", "api");
    const componentsDir = path.join(process.cwd(), "src", "components");
    const entries: SchemaEntry[] = [];

    if (fs.existsSync(componentsDir)) {
      for (const file of walkDirectory(componentsDir)) {
        const uid = getComponentUidFromSchemaFile(file);
        if (!matchesFilters(uid, include, exclude)) continue;
        const schema = readSchema(file);
        if (!schema) continue;
        const modelName = `${path.basename(path.dirname(file))}.${path.parse(file).name}`;
        entries.push({
          kind: "component",
          uid,
          modelName,
          interfaceName: toInterfaceName(modelName),
          fileName: _.camelCase(modelName),
          schema,
          file,
        });
      }
    }

    if (fs.existsSync(apiDir)) {
      // Only `schema.json` files describe content types; ignore other JSON (e.g. documentation output)
      for (const file of walkDirectory(apiDir).filter((f) => path.basename(f) === "schema.json")) {
        const uid = getApiUidFromSchemaFile(file, apiDir);
        if (!matchesFilters(uid, include, exclude)) continue;
        const schema = readSchema(file);
        if (!schema) continue;
        const modelName = path.basename(path.dirname(file));
        entries.push({
          kind: "api",
          uid,
          modelName,
          interfaceName: toInterfaceName(modelName),
          fileName: _.camelCase(modelName),
          schema,
          file,
        });
      }
    }

    // Warn about interface name collisions, which would silently overwrite each other
    const builtIns = new Set([...builtInInterfaces, ...(options.inputTypes ? builtInInputInterfaces : [])]);
    const seen = new Map<string, string>();
    const generatedNames = (entry: SchemaEntry) =>
      options.inputTypes ? [entry.interfaceName, inputName(entry.interfaceName)] : [entry.interfaceName];
    for (const entry of entries) {
      for (const name of generatedNames(entry)) {
        const clash = builtIns.has(name) ? "a built-in type" : seen.get(name);
        if (clash) {
          strapi.log.warn(
            `[gen-types] ${entry.uid} generates interface "${name}", which clashes with ${clash}. ` +
              `Use the "exclude" option to skip one of them.`
          );
        }
        seen.set(name, entry.uid);
      }
    }

    return entries;
  };

  const buildBuiltIns = (extendTypes?: ExtendTypes) => ({
    media: buildMediaFields(extendTypes?.Media) + "\n" + buildMediaFormatFields(extendTypes?.MediaFormat),
    user: buildUserFields(extendTypes?.User),
    role: buildRoleFields(extendTypes?.Role),
    findOne: buildFindOnePayload(extendTypes?.FindOne),
    findMany: buildFindManyPayload(extendTypes?.FindMany),
  });

  /**
   * Generate interface strings keyed by interface name (used by the admin UI)
   */
  const generateInterfaceStrings = (
    include?: Patterns,
    exclude?: Patterns,
    extendTypes?: ExtendTypes,
    options: GenerateOptions = {}
  ): Record<string, string> => {
    const result: Record<string, string> = {};
    for (const entry of collectSchemas(include, exclude, options)) {
      const isComponent = entry.kind === "component";
      result[entry.interfaceName] = generateInterfaceFromSchema(
        entry.modelName,
        entry.schema,
        isComponent,
        include,
        exclude
      ).interfaceString;
      if (options.inputTypes) {
        result[inputName(entry.interfaceName)] = generateInputInterfaceFromSchema(
          entry.modelName,
          entry.schema,
          isComponent,
          include,
          exclude
        ).interfaceString;
      }
    }
    const builtIns = buildBuiltIns(extendTypes);
    result.Media = builtIns.media;
    result.User = builtIns.user;
    result.Role = builtIns.role;
    result.FindOnePayload = builtIns.findOne;
    result.FindManyPayload = builtIns.findMany;
    if (options.inputTypes) result.RelationInput = relationInputTypes;
    return result;
  };

  const withHeader = (imports: string, body: string) =>
    imports ? `${fileHeader}${imports}\n\n${body}` : `${fileHeader}\n${body}`;

  /**
   * Generate TypeScript interfaces from Strapi schema files and write them to disk
   */
  const generateInterfaces = (
    outPath: string,
    singleFile: boolean,
    singleQuote: boolean = true,
    clearOutput: boolean = false,
    include?: Patterns,
    exclude?: Patterns,
    extendTypes?: ExtendTypes,
    options: GenerateOptions = {}
  ) => {
    try {
      const quoteSymbol = singleQuote === false ? `"` : `'`;

      if (clearOutput) {
        assertSafeToClear(outPath);
        fs.rmSync(outPath, { recursive: true, force: true });
      }

      const entries = collectSchemas(include, exclude, options);
      const builtIns = buildBuiltIns(extendTypes);

      if (singleFile) {
        const declared = new Set([
          ...builtInInterfaces,
          ...builtInInputInterfaces,
          ...entries.map((e) => e.interfaceName),
          ...(options.inputTypes ? entries.map((e) => inputName(e.interfaceName)) : []),
        ]);
        const unresolved = new Set<string>();
        let body = "";

        for (const entry of entries) {
          const { interfaceString, imports } = generateEntry(entry, include, exclude, options);
          body += `\n${interfaceString}`;
          imports.filter((name) => !declared.has(name)).forEach((name) => unresolved.add(name));
        }

        body += `\n${builtIns.media}\n${builtIns.user}\n${builtIns.role}\n${builtIns.findOne}\n${builtIns.findMany}`;
        if (options.inputTypes) body += `\n${relationInputTypes}`;

        fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
        fs.writeFileSync(outPath, withHeader(constructImports(Array.from(unresolved), quoteSymbol), body));
        strapi.log.info(`Generated consolidated interfaces at ${outPath}`);
      } else {
        fs.mkdirSync(outPath, { recursive: true });

        // Map every generated name to the file it lives in
        const modules = new Map<string, string>();
        for (const entry of entries) {
          modules.set(entry.interfaceName, entry.fileName);
          modules.set(inputName(entry.interfaceName), entry.fileName);
        }
        const moduleFor = (name: string) => builtInModules[name] ?? modules.get(name) ?? _.camelCase(name);

        for (const entry of entries) {
          const { interfaceString, imports } = generateEntry(entry, include, exclude, options);
          const importStatements = constructImports(
            imports.filter((name) => moduleFor(name) !== entry.fileName),
            quoteSymbol,
            moduleFor
          );
          const outputFilePath = path.resolve(outPath, `${entry.fileName}.ts`);
          fs.writeFileSync(outputFilePath, withHeader(importStatements, interfaceString));
          strapi.log.info(`Generated interface for ${entry.modelName} at ${outputFilePath}`);
        }

        const builtInFiles: Record<string, string> = {
          user: withHeader(constructImports(["Role"], quoteSymbol), builtIns.user),
          role: withHeader("", builtIns.role),
          media: withHeader("", builtIns.media),
          findOnePayload: withHeader("", builtIns.findOne),
          findManyPayload: withHeader("", builtIns.findMany),
        };
        if (options.inputTypes) builtInFiles.relationInput = withHeader("", relationInputTypes);

        for (const [name, content] of Object.entries(builtInFiles)) {
          fs.writeFileSync(path.resolve(outPath, `${name}.ts`), content);
        }

        if (options.indexFile) {
          if (entries.some((e) => e.fileName === "index")) {
            strapi.log.warn(`[gen-types] Skipping index.ts: a generated type already uses that file name.`);
          } else {
            const modulesToExport = _.uniq([...entries.map((e) => e.fileName), ...Object.keys(builtInFiles)]);
            const exportLines = modulesToExport
              .map((mod) => `export type * from ${quoteSymbol}./${mod}${quoteSymbol};`)
              .join("\n");
            fs.writeFileSync(path.resolve(outPath, "index.ts"), withHeader("", `${exportLines}\n`));
          }
        }
      }

      generationStats = {
        lastGenerated: new Date().toISOString(),
        status: "success",
        errorMessage: undefined,
      };
    } catch (error: any) {
      generationStats = {
        lastGenerated: new Date().toISOString(),
        status: "error",
        errorMessage: error?.message || "Unknown error during type generation",
      };
      strapi.log.error(`Failed to generate types: ${error?.message ?? error}`);
      throw error;
    }
  };

  /**
   * Generate types using a plugin config object (what `register`, the admin API and the CLI use)
   */
  const generateFromConfig = (config: GenTypesConfig) =>
    generateInterfaces(
      config.outputLocation,
      !!config.singleFile,
      config.prettier?.singleQuote,
      !!config.clearOutput,
      config.include,
      config.exclude,
      config.extendTypes,
      { inputTypes: !!config.inputTypes, indexFile: !!config.indexFile }
    );

  /**
   * Get generation statistics for the dashboard widget
   */
  const getGenerationStats = () => {
    const config: GenTypesConfig = strapi.config.get("plugin::gen-types");

    let apiCount = 0;
    let componentCount = 0;
    try {
      const entries = collectSchemas(config?.include, config?.exclude);
      apiCount = entries.filter((e) => e.kind === "api").length;
      componentCount = entries.filter((e) => e.kind === "component").length;
    } catch (error: any) {
      strapi.log.error(`Error counting types: ${error?.message ?? error}`);
    }

    const hasFilters =
      normalizePatterns(config?.include).length > 0 || normalizePatterns(config?.exclude).length > 0;
    const hasExtendedTypes = !!config?.extendTypes && Object.keys(config.extendTypes).length > 0;

    return {
      lastGenerated: generationStats.lastGenerated,
      status: generationStats.status,
      errorMessage: generationStats.errorMessage,
      totalTypes: apiCount + componentCount,
      apiTypes: apiCount,
      componentTypes: componentCount,
      outputLocation: config?.outputLocation || "src/genTypes",
      singleFile: !!config?.singleFile,
      inputTypes: !!config?.inputTypes,
      hasFilters,
      hasExtendedTypes,
      isProduction: process.env.NODE_ENV === "production",
    };
  };

  return {
    walkDirectory,
    getModelNameFromTarget,
    generateTypeForAttribute,
    generateInterfaceFromSchema,
    collectSchemas,
    generateInputInterfaceFromSchema,
    generateInterfaceStrings,
    generateInterfaces,
    generateFromConfig,
    getGenerationStats,
  };
};

export default service;
