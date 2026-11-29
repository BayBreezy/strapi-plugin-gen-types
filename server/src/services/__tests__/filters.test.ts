import path from "path";
import { getApiUidFromSchemaFile, getComponentUidFromSchemaFile, matchesFilters } from "../service";

describe("matchesFilters", () => {
  it("includes everything when no filters are set", () => {
    expect(matchesFilters("api::article.article")).toBe(true);
    expect(matchesFilters("component::shared.seo", [], [])).toBe(true);
  });

  it("applies include globs", () => {
    expect(matchesFilters("api::blog.post", ["api::blog.*"])).toBe(true);
    expect(matchesFilters("api::shop.product", ["api::blog.*"])).toBe(false);
  });

  it("applies exclude globs after include", () => {
    expect(matchesFilters("api::blog.draft", ["api::blog.*"], ["api::blog.draft"])).toBe(false);
  });

  it("accepts a single pattern string (e.g. from an env var)", () => {
    expect(matchesFilters("api::blog.post", "api::blog.*")).toBe(true);
    expect(matchesFilters("api::blog.post", undefined, "api::blog.*")).toBe(false);
  });

  it("always keeps core types unless explicitly excluded", () => {
    for (const uid of [
      "plugin::users-permissions.user",
      "plugin::users-permissions.role",
      "plugin::upload.file",
    ]) {
      expect(matchesFilters(uid, ["api::blog.*"])).toBe(true);
      expect(matchesFilters(uid, [], [uid])).toBe(false);
    }
  });

  it("does not treat other plugin UIDs as core", () => {
    expect(matchesFilters("plugin::i18n.locale", ["api::*"])).toBe(false);
  });
});

describe("UID derivation", () => {
  const apiDir = path.join("/project", "src", "api");

  it("derives api::<api>.<contentType> from the standard Strapi layout", () => {
    expect(
      getApiUidFromSchemaFile(path.join(apiDir, "blog", "content-types", "post", "schema.json"), apiDir)
    ).toBe("api::blog.post");
    expect(
      getApiUidFromSchemaFile(path.join(apiDir, "article", "content-types", "article", "schema.json"), apiDir)
    ).toBe("api::article.article");
  });

  it("falls back to the parent folder name for non-standard layouts", () => {
    expect(getApiUidFromSchemaFile(path.join(apiDir, "vehicle", "schema.json"), apiDir)).toBe(
      "api::vehicle.vehicle"
    );
    expect(getApiUidFromSchemaFile(path.join(apiDir, "vehicle", "schema.json"))).toBe("api::vehicle.vehicle");
  });

  it("derives component::<category>.<name>", () => {
    expect(
      getComponentUidFromSchemaFile(path.join("/project", "src", "components", "shared", "seo.json"))
    ).toBe("component::shared.seo");
  });
});
