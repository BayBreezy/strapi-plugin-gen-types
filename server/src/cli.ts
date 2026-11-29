import fs from "fs";
import os from "os";
import path from "path";
import util from "util";
import pluginConfig, { type GenTypesConfig } from "./config";
import serviceFactory from "./services/service";

type Env = Record<string, string | undefined>;
type Logger = Pick<Console, "log" | "warn" | "error">;

export const HELP = `Usage: strapi-gen-types [options]

Generate TypeScript types from your Strapi schemas without starting Strapi.
Run it from the root of your Strapi project.

Options are read from config/plugins.js (or dist/config/plugins.js for TypeScript
projects), then GEN_TYPES_* environment variables, then the flags below.

Options:
  --out <path>          Output folder (or file with --single-file)
  --single-file         Write every type into a single file
  --clear-output        Remove the output folder/file before generating
  --include <glob>      Only generate matching UIDs (repeatable), e.g. "api::blog.*"
  --exclude <glob>      Skip matching UIDs (repeatable)
  --input-types         Also generate <Name>Input types for create/update payloads
  --index-file          Write an index.ts re-exporting every type (multi-file mode)
  --double-quotes       Use double quotes in generated imports
  --config <file>       Load plugin config from this JS file instead of config/plugins.js
  --no-config           Do not load any config file
  --check               Do not write anything; exit with code 1 if the types are out of date
  --verbose             Log every generated file
  -h, --help            Show this help
`;

const toBool = (value: string | undefined, fallback: boolean) =>
  value === undefined ? fallback : ["true", "1", "yes", "on"].includes(value.trim().toLowerCase());

/**
 * A minimal implementation of Strapi's `env` config helper.
 */
export const createEnv = (vars: Env) => {
  const env = (key: string, fallback?: any) => (vars[key] === undefined ? fallback : vars[key]);
  env.bool = (key: string, fallback?: boolean) => toBool(vars[key], fallback as boolean);
  env.int = (key: string, fallback?: number) =>
    vars[key] === undefined ? fallback : parseInt(vars[key]!, 10);
  env.float = (key: string, fallback?: number) =>
    vars[key] === undefined ? fallback : parseFloat(vars[key]!);
  env.json = (key: string, fallback?: any) => {
    if (vars[key] === undefined) return fallback;
    try {
      return JSON.parse(vars[key]!);
    } catch {
      return fallback;
    }
  };
  env.array = (key: string, fallback?: string[]) => {
    const value = vars[key];
    if (value === undefined) return fallback;
    return value
      .replace(/^\[|\]$/g, "")
      .split(",")
      .map((v) => v.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
  };
  env.date = (key: string, fallback?: Date) => (vars[key] === undefined ? fallback : new Date(vars[key]!));
  env.oneOf = (key: string, expected: string[], fallback?: string) =>
    vars[key] !== undefined && expected.includes(vars[key]!) ? vars[key] : fallback;
  return env;
};

/**
 * Read a `.env` file in the project, without touching `process.env`.
 */
const readDotEnv = (cwd: string): Env => {
  const file = path.join(cwd, ".env");
  const parseEnv = (util as any).parseEnv as ((content: string) => Env) | undefined;
  if (!fs.existsSync(file) || typeof parseEnv !== "function") return {};
  return parseEnv(fs.readFileSync(file, "utf-8"));
};

/**
 * Load the `gen-types` config from the user's Strapi plugins config file.
 */
export const loadUserConfig = (
  cwd: string,
  env: ReturnType<typeof createEnv>,
  logger: Logger,
  configFile?: string
): Partial<GenTypesConfig> => {
  const candidates = configFile
    ? [path.resolve(cwd, configFile)]
    : ["config/plugins.js", "config/plugins.cjs", "dist/config/plugins.js"].map((f) => path.join(cwd, f));
  const file = candidates.find((f) => fs.existsSync(f));

  if (!file) {
    if (configFile) throw new Error(`Config file not found: ${configFile}`);
    if (fs.existsSync(path.join(cwd, "config", "plugins.ts"))) {
      logger.warn(
        "[gen-types] config/plugins.ts can't be read directly. Run `strapi build` first (to create " +
          "dist/config/plugins.js) or pass options as flags / GEN_TYPES_* env vars."
      );
    }
    return {};
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require(file);
  const exported = mod && mod.__esModule ? mod.default : (mod?.default ?? mod);
  const plugins = typeof exported === "function" ? exported({ env }) : exported;
  return plugins?.["gen-types"]?.config ?? {};
};

const listFiles = (target: string): Map<string, string> => {
  const files = new Map<string, string>();
  if (!fs.existsSync(target)) return files;
  if (fs.statSync(target).isFile()) {
    files.set(path.basename(target), fs.readFileSync(target, "utf-8"));
    return files;
  }
  for (const name of fs.readdirSync(target)) {
    const full = path.join(target, name);
    if (name.endsWith(".ts") && fs.statSync(full).isFile()) files.set(name, fs.readFileSync(full, "utf-8"));
  }
  return files;
};

/**
 * Run the CLI. Returns the process exit code.
 */
export const runCli = (
  argv: string[],
  { env: processEnv = process.env as Env, logger = console as Logger } = {}
): number => {
  let args: ReturnType<typeof parse>;
  const parse = (input: string[]) =>
    util.parseArgs({
      args: input,
      allowPositionals: false,
      options: {
        out: { type: "string" },
        "single-file": { type: "boolean" },
        "clear-output": { type: "boolean" },
        include: { type: "string", multiple: true },
        exclude: { type: "string", multiple: true },
        "input-types": { type: "boolean" },
        "index-file": { type: "boolean" },
        "double-quotes": { type: "boolean" },
        config: { type: "string" },
        "no-config": { type: "boolean" },
        check: { type: "boolean" },
        verbose: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    });

  try {
    args = parse(argv);
  } catch (error: any) {
    logger.error(`${error.message}\n\n${HELP}`);
    return 2;
  }
  const flags = args.values;

  if (flags.help) {
    logger.log(HELP);
    return 0;
  }

  const cwd = process.cwd();

  try {
    const env = createEnv({ ...readDotEnv(cwd), ...processEnv });
    const defaults = pluginConfig.default({ env }) as GenTypesConfig;
    const userConfig = flags["no-config"] ? {} : loadUserConfig(cwd, env, logger, flags.config);

    const fromFlags: Partial<GenTypesConfig> = {};
    if (flags.out !== undefined) fromFlags.outputLocation = flags.out;
    if (flags["single-file"]) fromFlags.singleFile = true;
    if (flags["clear-output"]) fromFlags.clearOutput = true;
    if (flags.include) fromFlags.include = flags.include;
    if (flags.exclude) fromFlags.exclude = flags.exclude;
    if (flags["input-types"]) fromFlags.inputTypes = true;
    if (flags["index-file"]) fromFlags.indexFile = true;

    const config: GenTypesConfig = {
      ...defaults,
      ...userConfig,
      ...fromFlags,
      prettier: {
        ...defaults.prettier,
        ...userConfig.prettier,
        ...(flags["double-quotes"] ? { singleQuote: false } : {}),
      },
    };
    pluginConfig.validator(config);

    const strapi = {
      log: {
        info: (msg: string) => flags.verbose && logger.log(msg),
        warn: (msg: string) => logger.warn(msg),
        error: (msg: string) => logger.error(msg),
        debug: () => {},
      },
      config: { get: () => config },
    } as any;
    const service = serviceFactory({ strapi });
    strapi.service = () => service;

    if (flags.check) {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gen-types-check-"));
      try {
        const tmpOut = config.singleFile ? path.join(tmpDir, path.basename(config.outputLocation)) : tmpDir;
        service.generateFromConfig({ ...config, outputLocation: tmpOut, clearOutput: false });

        const expected = listFiles(tmpOut);
        const actual = listFiles(path.resolve(cwd, config.outputLocation));
        const outdated = [...expected.keys()].filter((name) => actual.get(name) !== expected.get(name));

        if (outdated.length > 0) {
          logger.error(
            `[gen-types] Types in ${config.outputLocation} are out of date:\n` +
              outdated.map((name) => `  - ${name}`).join("\n") +
              `\nRun \`strapi-gen-types\` to update them.`
          );
          return 1;
        }
        logger.log(`[gen-types] Types in ${config.outputLocation} are up to date.`);
        return 0;
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }

    service.generateFromConfig({ ...config, outputLocation: path.resolve(cwd, config.outputLocation) });
    const count = service.collectSchemas(config.include, config.exclude).length;
    logger.log(
      `[gen-types] Generated types for ${count} content types and components in ${config.outputLocation}`
    );
    return 0;
  } catch (error: any) {
    logger.error(`[gen-types] ${error?.message ?? error}`);
    return 1;
  }
};
