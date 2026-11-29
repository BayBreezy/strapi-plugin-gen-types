/**
 * Application methods
 */
import bootstrap from "./bootstrap";
import destroy from "./destroy";
import register from "./register";

/**
 * Plugin server methods
 */
import config from "./config";
import controllers from "./controllers";
import routes from "./routes";
import services from "./services";

export type { GenTypesConfig } from "./config";
export { runCli } from "./cli";

export default {
  register,
  bootstrap,
  destroy,
  config,
  controllers,
  routes,
  services,
};
