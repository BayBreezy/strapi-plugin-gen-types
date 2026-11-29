import config from "../../config";
import routes from "../../routes";

describe("config", () => {
  const env = Object.assign((_key: string, fallback: any) => fallback, {
    bool: (_key: string, fallback: any) => fallback,
    array: (_key: string, fallback: any) => fallback,
  });

  it("provides sensible defaults", () => {
    expect(config.default({ env })).toMatchObject({
      outputLocation: "src/genTypes",
      singleFile: false,
      clearOutput: false,
      include: [],
      exclude: [],
      prettier: { singleQuote: true },
    });
  });

  it("parses booleans and arrays from env vars", () => {
    const calls: string[] = [];
    const trackingEnv = Object.assign((_key: string, fallback: any) => fallback, {
      bool: (key: string, fallback: any) => (calls.push(`bool:${key}`), fallback),
      array: (key: string, fallback: any) => (calls.push(`array:${key}`), fallback),
    });

    config.default({ env: trackingEnv });

    expect(calls).toEqual(
      expect.arrayContaining([
        "bool:GEN_TYPES_SINGLE_FILE",
        "bool:GEN_TYPES_CLEAR_OUTPUT",
        "bool:GEN_TYPES_SINGLE_QUOTE",
        "array:GEN_TYPES_INCLUDE",
        "array:GEN_TYPES_EXCLUDE",
      ])
    );
  });

  describe("validator", () => {
    const valid = { outputLocation: "src/genTypes", singleFile: false };

    it("accepts a valid config", () => {
      expect(() =>
        config.validator({ ...valid, include: ["api::*"], extendTypes: { User: "age?: number;" } })
      ).not.toThrow();
    });

    it("requires outputLocation", () => {
      expect(() => config.validator({ ...valid, outputLocation: "" })).toThrow(/outputLocation/);
    });

    it("rejects non-array filters", () => {
      expect(() => config.validator({ ...valid, include: 42 as any })).toThrow(/include/);
    });

    it("accepts null filters", () => {
      expect(() => config.validator({ ...valid, include: null as any, exclude: null as any })).not.toThrow();
    });

    it("warns about (but accepts) unknown extendTypes keys", () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      expect(() => config.validator({ ...valid, extendTypes: { Usr: "x: 1;" } as any })).not.toThrow();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("Usr"));
      warn.mockRestore();
    });

    it("rejects non-string extendTypes values", () => {
      expect(() => config.validator({ ...valid, extendTypes: { User: { age: "number" } } as any })).toThrow(
        /extendTypes.User/
      );
    });
  });
});

describe("routes", () => {
  it("requires an authenticated admin with the plugin permission on every route", () => {
    for (const route of routes.admin.routes) {
      expect(route.config).not.toHaveProperty("auth", false);
      expect(route.config.policies).toEqual(
        expect.arrayContaining([
          "admin::isAuthenticatedAdmin",
          { name: "admin::hasPermissions", config: { actions: ["plugin::gen-types.menu-link"] } },
        ])
      );
    }
  });
});
