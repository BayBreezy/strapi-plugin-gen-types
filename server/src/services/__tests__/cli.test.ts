import fs from "fs";
import path from "path";
import { createEnv, runCli } from "../../cli";
import { listTs, useFixtureProject } from "./fixtures";

const createLogger = () => {
  const lines = { log: [] as string[], warn: [] as string[], error: [] as string[] };
  return {
    lines,
    logger: {
      log: (msg: string) => lines.log.push(msg),
      warn: (msg: string) => lines.warn.push(msg),
      error: (msg: string) => lines.error.push(msg),
    },
  };
};

const writePluginsConfig = (dir: string, file: string, genTypesConfig: Record<string, any>) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(
    path.join(dir, file),
    `module.exports = ({ env }) => ({ "gen-types": { enabled: true, config: ${JSON.stringify(genTypesConfig)} } });\n`
  );
};

describe("createEnv", () => {
  const env = createEnv({
    BOOL: "true",
    OFF: "false",
    LIST: "api::a.*, api::b.*",
    JSONLIST: '["x","y"]',
    N: "42",
  });

  it("mirrors Strapi's env helpers", () => {
    expect(env("MISSING", "fallback")).toBe("fallback");
    expect(env.bool("BOOL", false)).toBe(true);
    expect(env.bool("OFF", true)).toBe(false);
    expect(env.bool("MISSING", true)).toBe(true);
    expect(env.array("LIST", [])).toEqual(["api::a.*", "api::b.*"]);
    expect(env.array("JSONLIST", [])).toEqual(["x", "y"]);
    expect(env.int("N", 0)).toBe(42);
  });
});

describe("runCli", () => {
  const project = useFixtureProject();

  it("prints help", () => {
    const { logger, lines } = createLogger();
    expect(runCli(["--help"], { env: {}, logger })).toBe(0);
    expect(lines.log.join()).toContain("Usage: strapi-gen-types");
  });

  it("rejects unknown flags", () => {
    const { logger, lines } = createLogger();
    expect(runCli(["--nope"], { env: {}, logger })).toBe(2);
    expect(lines.error.join()).toContain("--nope");
  });

  it("generates with defaults when there is no config", () => {
    const { logger, lines } = createLogger();

    expect(runCli([], { env: {}, logger })).toBe(0);

    expect(fs.existsSync(path.join(project.dir, "src", "genTypes", "article.ts"))).toBe(true);
    expect(lines.log.join()).toContain("Generated types for 9 content types and components");
  });

  it("applies flags", () => {
    const { logger } = createLogger();

    const code = runCli(
      [
        "--out",
        "types/strapi.ts",
        "--single-file",
        "--include",
        "api::blog.*",
        "--include",
        "component::shared.seo",
        "--input-types",
        "--double-quotes",
      ],
      { env: {}, logger }
    );

    expect(code).toBe(0);
    const content = fs.readFileSync(path.join(project.dir, "types", "strapi.ts"), "utf-8");
    expect(content).toContain("export interface Post {");
    expect(content).toContain("export interface PostInput {");
    expect(content).toContain("export interface SharedSeo {");
    expect(content).not.toContain("export interface Article {");
  });

  it("reads config/plugins.js and lets flags override it", () => {
    writePluginsConfig(project.dir, "config/plugins.js", {
      outputLocation: "generated",
      indexFile: true,
      exclude: ["api::tag.*"],
      extendTypes: { User: "nickname?: string;" },
    });
    const { logger } = createLogger();

    expect(runCli(["--input-types"], { env: {}, logger })).toBe(0);

    const outDir = path.join(project.dir, "generated");
    expect(listTs(outDir)).toEqual(expect.arrayContaining(["index.ts", "relationInput.ts", "article.ts"]));
    expect(listTs(outDir)).not.toContain("tag.ts");
    expect(fs.readFileSync(path.join(outDir, "user.ts"), "utf-8")).toContain("nickname?: string;");
  });

  it("falls back to dist/config/plugins.js for TypeScript projects", () => {
    writePluginsConfig(project.dir, "dist/config/plugins.js", { outputLocation: "from-dist" });
    const { logger } = createLogger();

    expect(runCli([], { env: {}, logger })).toBe(0);
    expect(fs.existsSync(path.join(project.dir, "from-dist", "article.ts"))).toBe(true);
  });

  it("warns when only config/plugins.ts exists", () => {
    fs.mkdirSync(path.join(project.dir, "config"), { recursive: true });
    fs.writeFileSync(path.join(project.dir, "config", "plugins.ts"), "export default {};");
    const { logger, lines } = createLogger();

    expect(runCli([], { env: {}, logger })).toBe(0);
    expect(lines.warn.join()).toContain("config/plugins.ts can't be read directly");
  });

  it("supports --config and --no-config", () => {
    writePluginsConfig(project.dir, "config/plugins.js", { outputLocation: "from-default" });
    writePluginsConfig(project.dir, "custom/gen.js", { outputLocation: "from-custom" });
    const { logger } = createLogger();

    expect(runCli(["--config", "custom/gen.js"], { env: {}, logger })).toBe(0);
    expect(fs.existsSync(path.join(project.dir, "from-custom", "article.ts"))).toBe(true);

    expect(runCli(["--no-config"], { env: {}, logger })).toBe(0);
    expect(fs.existsSync(path.join(project.dir, "src", "genTypes", "article.ts"))).toBe(true);
    expect(fs.existsSync(path.join(project.dir, "from-default"))).toBe(false);
  });

  it("reads GEN_TYPES_* variables from the environment and .env", () => {
    fs.writeFileSync(
      path.join(project.dir, ".env"),
      "GEN_TYPES_OUTPUT_LOCATION=from-dotenv\nGEN_TYPES_INDEX_FILE=true\n"
    );
    const { logger } = createLogger();

    expect(runCli([], { env: { GEN_TYPES_SINGLE_QUOTE: "false" }, logger })).toBe(0);

    const outDir = path.join(project.dir, "from-dotenv");
    expect(fs.existsSync(path.join(outDir, "index.ts"))).toBe(true);
    expect(fs.readFileSync(path.join(outDir, "article.ts"), "utf-8")).toContain('from "./media";');
  });

  it("reports config errors with a non-zero exit code", () => {
    const { logger, lines } = createLogger();

    expect(runCli(["--config", "missing.js"], { env: {}, logger })).toBe(1);
    expect(lines.error.join()).toContain("Config file not found");
  });

  describe("--check", () => {
    it("fails when types have not been generated", () => {
      const { logger, lines } = createLogger();

      expect(runCli(["--check"], { env: {}, logger })).toBe(1);
      expect(lines.error.join()).toContain("out of date");
      expect(fs.existsSync(path.join(project.dir, "src", "genTypes"))).toBe(false);
    });

    it("passes right after generating, then fails once a schema changes", () => {
      const { logger, lines } = createLogger();
      expect(runCli([], { env: {}, logger })).toBe(0);

      expect(runCli(["--check"], { env: {}, logger })).toBe(0);
      expect(lines.log.join()).toContain("up to date");

      const schemaFile = path.join(project.dir, "src", "api", "tag", "content-types", "tag", "schema.json");
      const schema = JSON.parse(fs.readFileSync(schemaFile, "utf-8"));
      schema.attributes.color = { type: "string" };
      fs.writeFileSync(schemaFile, JSON.stringify(schema));

      expect(runCli(["--check"], { env: {}, logger })).toBe(1);
      expect(lines.error.join()).toContain("- tag.ts");
    });

    it("works in single-file mode", () => {
      const { logger } = createLogger();
      expect(runCli(["--single-file", "--out", "types.ts"], { env: {}, logger })).toBe(0);
      expect(runCli(["--single-file", "--out", "types.ts", "--check"], { env: {}, logger })).toBe(0);
      expect(
        runCli(["--single-file", "--out", "types.ts", "--check", "--input-types"], { env: {}, logger })
      ).toBe(1);
    });

    it("never clears the real output", () => {
      const { logger } = createLogger();
      expect(runCli([], { env: {}, logger })).toBe(0);
      const marker = path.join(project.dir, "src", "genTypes", "keep.txt");
      fs.writeFileSync(marker, "keep");

      runCli(["--check", "--clear-output"], { env: {}, logger });

      expect(fs.existsSync(marker)).toBe(true);
    });
  });
});
