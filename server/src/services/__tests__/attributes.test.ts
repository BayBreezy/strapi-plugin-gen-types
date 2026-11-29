import { createService } from "./helpers";

describe("generateTypeForAttribute", () => {
  const { service } = createService();
  const typeOf = (attribute: any, include?: string[], exclude?: string[]) =>
    service.generateTypeForAttribute(attribute, include, exclude);

  it.each([
    ["string", "string"],
    ["text", "string"],
    ["email", "string"],
    ["password", "string"],
    ["richtext", "string"],
    ["uid", "string"],
    ["integer", "number"],
    ["biginteger", "number"],
    ["float", "number"],
    ["decimal", "number"],
    ["boolean", "boolean"],
    ["date", "Date | string"],
    ["datetime", "Date | string"],
    ["time", "Date | string"],
    ["json", "Record<string, any>"],
    ["blocks", "any[]"],
    ["somethingUnknown", "any"],
  ])("maps %s to %s", (type, expected) => {
    expect(typeOf({ type })).toBe(expected);
  });

  describe("enumeration", () => {
    it("builds a string literal union", () => {
      expect(typeOf({ type: "enumeration", enum: ["draft", "published"] })).toBe('"draft" | "published"');
    });

    it("escapes quotes and backslashes in values", () => {
      expect(typeOf({ type: "enumeration", enum: ['say "hi"', "back\\slash"] })).toBe(
        '"say \\"hi\\"" | "back\\\\slash"'
      );
    });

    it("falls back to string when no values are defined", () => {
      expect(typeOf({ type: "enumeration" })).toBe("string");
      expect(typeOf({ type: "enumeration", enum: [] })).toBe("string");
    });
  });

  describe("media", () => {
    it("handles single and multiple media", () => {
      expect(typeOf({ type: "media" })).toBe("Media | null");
      expect(typeOf({ type: "media", multiple: true })).toBe("Media[] | null");
    });
  });

  describe("relations", () => {
    it.each(["oneToMany", "manyToMany", "manyWay", "morphMany", "morphToMany"])(
      "%s is an array",
      (relation) => {
        expect(typeOf({ type: "relation", relation, target: "api::tag.tag" })).toBe("Tag[] | null");
      }
    );

    it.each(["oneToOne", "manyToOne", "oneWay", "morphOne", "morphToOne"])(
      "%s is a single value",
      (relation) => {
        expect(typeOf({ type: "relation", relation, target: "api::tag.tag" })).toBe("Tag | null");
      }
    );

    it("uses the content type name for multi content-type APIs", () => {
      expect(typeOf({ type: "relation", relation: "manyToOne", target: "api::blog.blog-post" })).toBe(
        "BlogPost | null"
      );
    });

    it("maps built-in plugin targets to built-in interfaces", () => {
      expect(
        typeOf({ type: "relation", relation: "manyToOne", target: "plugin::users-permissions.user" })
      ).toBe("User | null");
      expect(
        typeOf({ type: "relation", relation: "manyToOne", target: "plugin::users-permissions.role" })
      ).toBe("Role | null");
      expect(typeOf({ type: "relation", relation: "oneToMany", target: "plugin::upload.file" })).toBe(
        "Media[] | null"
      );
    });

    it("types unknown plugin/admin targets as any instead of importing a missing file", () => {
      expect(typeOf({ type: "relation", relation: "manyToOne", target: "admin::user" })).toBe("any");
      expect(typeOf({ type: "relation", relation: "manyToOne", target: "plugin::i18n.locale" })).toBe("any");
    });

    it("types relations without a target (polymorphic) as any", () => {
      expect(typeOf({ type: "relation", relation: "morphToMany" })).toBe("any");
    });

    it("types filtered-out targets as any", () => {
      expect(
        typeOf({ type: "relation", relation: "manyToOne", target: "api::tag.tag" }, [], ["api::tag.*"])
      ).toBe("any");
    });
  });

  describe("components", () => {
    it("handles single and repeatable components", () => {
      expect(typeOf({ type: "component", component: "shared.seo" })).toBe("SharedSeo | null");
      expect(typeOf({ type: "component", component: "shared.seo", repeatable: true })).toBe(
        "SharedSeo[] | null"
      );
    });

    it("types excluded components as any", () => {
      expect(typeOf({ type: "component", component: "shared.seo" }, [], ["component::shared.*"])).toBe("any");
    });
  });

  describe("dynamic zones", () => {
    it("builds a discriminated union of components", () => {
      expect(typeOf({ type: "dynamiczone", components: ["shared.quote", "shared.rich-text"] })).toBe(
        'Array<(SharedQuote & { __component: "shared.quote" }) | (SharedRichText & { __component: "shared.rich-text" })>'
      );
    });

    it("keeps excluded components as loose members of the union", () => {
      expect(
        typeOf(
          { type: "dynamiczone", components: ["shared.quote", "blocks.hero"] },
          [],
          ["component::blocks.*"]
        )
      ).toBe(
        'Array<(SharedQuote & { __component: "shared.quote" }) | { __component: "blocks.hero"; [key: string]: any }>'
      );
    });

    it("falls back to any[] when there are no components", () => {
      expect(typeOf({ type: "dynamiczone" })).toBe("any[]");
    });
  });
});

describe("generateInterfaceFromSchema", () => {
  const { service } = createService();

  it("adds meta fields for content types and only id for components", () => {
    const ct = service.generateInterfaceFromSchema("article", { attributes: {} }, false);
    expect(ct.interfaceString).toContain("documentId?: string;");
    expect(ct.interfaceString).toContain("publishedAt?: Date | string;");

    const component = service.generateInterfaceFromSchema("shared.seo", { attributes: {} }, true);
    expect(component.interfaceString).toContain("export interface SharedSeo {");
    expect(component.interfaceString).toContain("id?: number;");
    expect(component.interfaceString).not.toContain("documentId");
  });

  it("marks required fields as required and conditional fields as optional", () => {
    const { interfaceString } = service.generateInterfaceFromSchema(
      "article",
      {
        attributes: {
          title: { type: "string", required: true },
          subtitle: { type: "string" },
          promo: {
            type: "string",
            required: true,
            conditions: { visible: { "==": [{ var: "isPromo" }, true] } },
          },
        },
      },
      false
    );
    expect(interfaceString).toContain("  title: string;");
    expect(interfaceString).toContain("  subtitle?: string;");
    expect(interfaceString).toContain("  promo?: string;");
  });

  it("collects unique imports for relations, media, components and dynamic zones", () => {
    const { imports } = service.generateInterfaceFromSchema(
      "article",
      {
        attributes: {
          cover: { type: "media" },
          gallery: { type: "media", multiple: true },
          author: { type: "relation", relation: "manyToOne", target: "api::author.author" },
          coAuthors: { type: "relation", relation: "manyToMany", target: "api::author.author" },
          files: { type: "relation", relation: "oneToMany", target: "plugin::upload.file" },
          createdByAdmin: { type: "relation", relation: "oneToOne", target: "admin::user" },
          seo: { type: "component", component: "shared.seo" },
          body: { type: "dynamiczone", components: ["shared.seo", "shared.quote"] },
        },
      },
      false
    );
    expect(imports.sort()).toEqual(["Author", "Media", "SharedQuote", "SharedSeo"]);
  });

  it("tolerates a schema without attributes", () => {
    const { interfaceString, imports } = service.generateInterfaceFromSchema("empty", {} as any, false);
    expect(interfaceString).toContain("export interface Empty {");
    expect(imports).toEqual([]);
  });
});
