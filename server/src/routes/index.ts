const policies = [
  "admin::isAuthenticatedAdmin",
  {
    name: "admin::hasPermissions",
    config: { actions: ["plugin::gen-types.menu-link"] },
  },
];

export default {
  admin: {
    type: "admin",
    routes: [
      {
        method: "GET",
        path: "/",
        handler: "controller.index",
        config: { policies },
      },
      {
        method: "GET",
        path: "/stats",
        handler: "controller.getStats",
        config: { policies },
      },
      {
        method: "POST",
        path: "/regenerate",
        handler: "controller.regenerate",
        config: { policies },
      },
    ],
  },
};
