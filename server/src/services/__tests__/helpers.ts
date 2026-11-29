import serviceFactory from "../service";
import { pluginName } from "../../genTypes/types";

/**
 * Build the service with a minimal mocked `strapi` instance.
 */
export const createService = (config: Record<string, any> = {}) => {
  const strapi = {
    service: jest.fn(),
    log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
    config: { get: jest.fn(() => config) },
  } as any;

  const service = serviceFactory({ strapi });

  strapi.service.mockImplementation((name: string) => {
    if (name === `plugin::${pluginName}.service`) {
      return service;
    }
    throw new Error(`Unknown service ${name}`);
  });

  return { service, strapi };
};
