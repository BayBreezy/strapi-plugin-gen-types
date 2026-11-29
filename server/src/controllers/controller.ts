import type { Core } from "@strapi/strapi";
import { pluginName } from "../genTypes/types";
import type { GenTypesConfig } from "../config";

const controller = ({ strapi }: { strapi: Core.Strapi }) => {
  const getConfig = (): GenTypesConfig => strapi.config.get("plugin::gen-types");
  const getService = () => strapi.plugin(pluginName).service("service");

  return {
    index() {
      const config = getConfig();
      return getService().generateInterfaceStrings(config?.include, config?.exclude, config?.extendTypes, {
        inputTypes: !!config?.inputTypes,
      });
    },

    getStats() {
      return getService().getGenerationStats();
    },

    async regenerate(ctx) {
      if (process.env.NODE_ENV === "production") {
        return ctx.badRequest("Type generation is disabled in production");
      }

      try {
        await getService().generateFromConfig(getConfig());
        return { success: true };
      } catch (error: any) {
        strapi.log.error(`Failed to regenerate types: ${error?.message ?? error}`);
        return ctx.badRequest(error?.message || "Failed to regenerate types");
      }
    },
  };
};

export default controller;
