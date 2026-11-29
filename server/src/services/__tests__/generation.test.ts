import fs from "fs";
import os from "os";
import path from "path";
import { createService } from "./helpers";
import { ct, listTs, typeCheck, writeTree, fixtureProject } from "./fixtures";

describe("generateInterfaces (end to end)", () => {
  let projectDir: string;
  let cwdSpy: jest.SpyInstance;

  beforeEach(() => {
    projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "gen-types-"));
    writeTree(projectDir, fixtureProject);
    cwdSpy = jest.spyOn(process, "cwd").mockReturnValue(projectDir);
  });

  afterEach(() => {
    cwdSpy.mockRestore();
    fs.rmSync(projectDir, { recursive: true, force: true });
  });

  describe("multi-file output", () => {
    it("writes one file per type and the output type-checks", () => {
      const { service } = createService();
      const outDir = path.join(projectDir, "src", "genTypes");

      service.generateInterfaces(outDir, false);

      expect(listTs(outDir)).toEqual([
        "article.ts",
        "author.ts",
        "category.ts",
        "findManyPayload.ts",
        "findOnePayload.ts",
        "media.ts",
        "post.ts",
        "role.ts",
        "sharedMedia.ts",
        "sharedQuote.ts",
        "sharedRichText.ts",
        "sharedSeo.ts",
        "tag.ts",
        "user.ts",
      ]);

      expect(typeCheck(listTs(outDir).map((f) => path.join(outDir, f)))).toEqual([]);
    });

    it("generates the expected article interface", () => {
      const { service } = createService();
      const outDir = path.join(projectDir, "src", "genTypes");

      service.generateInterfaces(outDir, false);
      const article = fs.readFileSync(path.join(outDir, "article.ts"), "utf-8");

      expect(article).toContain("import type { Media } from './media';");
      expect(article).toContain("import type { Author } from './author';");
      expect(article).toContain("import type { User } from './user';");
      expect(article).toContain("import type { SharedSeo } from './sharedSeo';");
      expect(article).toContain("import type { SharedQuote } from './sharedQuote';");
      expect(article).not.toContain("from './file'");
      expect(article).toContain("  title: string;");
      expect(article).toContain('  status?: "draft" | "in-review" | "published";');
      expect(article).toContain("  attachments?: Media[] | null;");
      expect(article).toContain("  reviewer?: any;");
      expect(article).toContain("  content?: any[];");
      expect(article).toContain(
        '  body?: Array<(SharedQuote & { __component: "shared.quote" }) | (SharedRichText & { __component: "shared.rich-text" })>;'
      );
    });

    it("creates nested output directories", () => {
      const { service } = createService();
      const outDir = path.join(projectDir, "types", "strapi", "generated");

      service.generateInterfaces(outDir, false);

      expect(fs.existsSync(path.join(outDir, "article.ts"))).toBe(true);
    });

    it("uses double quotes when singleQuote is false", () => {
      const { service } = createService();
      const outDir = path.join(projectDir, "out");

      service.generateInterfaces(outDir, false, false);

      expect(fs.readFileSync(path.join(outDir, "article.ts"), "utf-8")).toContain(
        'import type { Author } from "./author";'
      );
      expect(fs.readFileSync(path.join(outDir, "user.ts"), "utf-8")).toContain(
        'import type { Role } from "./role";'
      );
    });
  });

  describe("single-file output", () => {
    it("writes every interface into one file with no imports, and it type-checks", () => {
      const { service } = createService();
      const outFile = path.join(projectDir, "types", "nested", "strapi.ts");

      service.generateInterfaces(outFile, true);
      const content = fs.readFileSync(outFile, "utf-8");

      expect(content).not.toContain("import ");
      for (const name of [
        "Article",
        "Author",
        "Post",
        "Category",
        "Tag",
        "SharedSeo",
        "SharedMedia",
        "Media",
        "User",
      ]) {
        expect(content).toContain(`export interface ${name} {`);
      }
      expect(typeCheck([outFile])).toEqual([]);
    });

    it("type-checks when filters remove referenced types", () => {
      const { service } = createService();
      const outFile = path.join(projectDir, "strapi.ts");

      service.generateInterfaces(outFile, true, true, false, [], ["api::tag.*", "component::shared.quote"]);
      const content = fs.readFileSync(outFile, "utf-8");

      expect(content).not.toContain("export interface Tag {");
      expect(content).toContain("  tags?: any;");
      expect(content).toContain('{ __component: "shared.quote"; [key: string]: any }');
      expect(typeCheck([outFile])).toEqual([]);
    });
  });

  describe("schema discovery", () => {
    it("ignores non-schema JSON files under src/api", () => {
      const { service } = createService();
      const names = service.collectSchemas().map((e) => e.interfaceName);

      expect(names).not.toContain("1.0.0");
      expect(names).not.toContain("100");
      expect(names).toEqual(
        expect.arrayContaining(["Article", "Author", "Tag", "Post", "Category", "SharedSeo", "SharedMedia"])
      );
    });

    it("matches include filters against the real api::<api>.<contentType> UID", () => {
      const { service } = createService();
      const entries = service.collectSchemas(["api::blog.*"]);

      expect(entries.map((e) => e.uid).sort()).toEqual(["api::blog.category", "api::blog.post"]);
    });

    it("skips invalid schema files with a warning instead of crashing", () => {
      fs.writeFileSync(path.join(projectDir, "src", "components", "shared", "broken.json"), "{ not json");
      const { service, strapi } = createService();

      const names = service.collectSchemas().map((e) => e.interfaceName);

      expect(names).not.toContain("SharedBroken");
      expect(strapi.log.warn).toHaveBeenCalledWith(expect.stringContaining("broken.json"));
    });

    it("warns when a content type clashes with a built-in interface", () => {
      writeTree(projectDir, {
        src: {
          api: { role: { "content-types": { role: { "schema.json": ct({ name: { type: "string" } }) } } } },
        },
      });
      const { service, strapi } = createService();

      service.collectSchemas();

      expect(strapi.log.warn).toHaveBeenCalledWith(expect.stringContaining('"Role"'));
    });
  });

  describe("clearOutput", () => {
    it("removes stale files before generating", () => {
      const { service } = createService();
      const outDir = path.join(projectDir, "src", "genTypes");
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, "deletedModel.ts"), "export interface DeletedModel {}");

      service.generateInterfaces(outDir, false, true, true);

      expect(fs.existsSync(path.join(outDir, "deletedModel.ts"))).toBe(false);
      expect(fs.existsSync(path.join(outDir, "article.ts"))).toBe(true);
    });

    it.each([".", "src", "src/api", "config", ".."])("refuses to clear the protected path %s", (location) => {
      const { service } = createService();

      expect(() => service.generateInterfaces(path.join(projectDir, location), false, true, true)).toThrow(
        /Refusing to clear/
      );
      expect(fs.existsSync(path.join(projectDir, "src", "api", "article"))).toBe(true);
    });
  });

  describe("admin helpers", () => {
    it("returns distinct interfaces for components in the same category", () => {
      const { service } = createService();
      const strings = service.generateInterfaceStrings();

      expect(Object.keys(strings)).toEqual(
        expect.arrayContaining([
          "SharedSeo",
          "SharedMedia",
          "SharedQuote",
          "SharedRichText",
          "Post",
          "Category",
        ])
      );
      expect(strings).not.toHaveProperty("Shared");
      expect(strings.SharedSeo).toContain("export interface SharedSeo {");
      expect(strings.User).toContain("export interface User {");
    });

    it("reports stats, including success after a generation", () => {
      const { service } = createService({
        outputLocation: "src/genTypes",
        singleFile: false,
        include: [],
        exclude: ["api::tag.*"],
        extendTypes: { User: "nickname?: string;" },
      });

      service.generateInterfaces(path.join(projectDir, "src", "genTypes"), false);
      const stats = service.getGenerationStats();

      expect(stats).toMatchObject({
        status: "success",
        apiTypes: 4,
        componentTypes: 4,
        totalTypes: 8,
        outputLocation: "src/genTypes",
        hasFilters: true,
        hasExtendedTypes: true,
      });
      expect(typeof stats.lastGenerated).toBe("string");
    });

    it("records the error when generation fails", () => {
      const { service } = createService({ outputLocation: "x" });

      expect(() => service.generateInterfaces(projectDir, false, true, true)).toThrow();
      expect(service.getGenerationStats()).toMatchObject({
        status: "error",
        errorMessage: expect.stringContaining("Refusing to clear"),
      });
    });
  });
});
