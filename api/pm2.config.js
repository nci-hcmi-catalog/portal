module.exports = {
  /**
   * Application configuration section
   * http://pm2.keymetrics.io/docs/usage/application-declaration/
   */
  apps: [
    {
      name: 'hcmi-api',
      script: 'index.js',
      output: '../../logs/out.log',
      error: '../../logs/error.log',
      log: '../../logs/combined.outerr.log',
      env: {
        PORT: 5050,
        ES_UPDATE_INDEX: 'hcmi-update',
      },
      env_dev: {
        DISABLE_GRAPHQL_INTROSPECTION: false,
        ES_PASS: process.env.ES_PASS,
        ES_URL: process.env.ES_URL,
        ES_USER: process.env.ES_USER,
        LOG_LEVEL: 'debug',
        NODE_ENV: 'dev',
        SEARCH_ENGINE_AUTH_REGION: process.env.SEARCH_ENGINE_AUTH_REGION,
        SEARCH_ENGINE_AUTH_SERVICE: process.env.SEARCH_ENGINE_AUTH_SERVICE,
        SEARCH_ENGINE_AUTH_TYPE: process.env.SEARCH_ENGINE_AUTH_TYPE,
      },
      env_staging: {
        DISABLE_GRAPHQL_INTROSPECTION: true,
        ES_PASS: process.env.ES_PASS,
        ES_URL: process.env.ES_URL,
        ES_USER: process.env.ES_USER,
        LOG_LEVEL: 'info',
        NODE_ENV: 'staging',
        SEARCH_ENGINE_AUTH_REGION: process.env.SEARCH_ENGINE_AUTH_REGION,
        SEARCH_ENGINE_AUTH_SERVICE: process.env.SEARCH_ENGINE_AUTH_SERVICE,
        SEARCH_ENGINE_AUTH_TYPE: process.env.SEARCH_ENGINE_AUTH_TYPE,
      },
      env_prd: {
        DISABLE_GRAPHQL_INTROSPECTION: true,
        ES_PASS: process.env.ES_PASS,
        ES_URL: process.env.ES_URL,
        ES_USER: process.env.ES_USER,
        LOG_LEVEL: 'info',
        NODE_ENV: 'production',
        SEARCH_ENGINE_AUTH_REGION: process.env.SEARCH_ENGINE_AUTH_REGION,
        SEARCH_ENGINE_AUTH_SERVICE: process.env.SEARCH_ENGINE_AUTH_SERVICE,
        SEARCH_ENGINE_AUTH_TYPE: process.env.SEARCH_ENGINE_AUTH_TYPE,
      },
    },
  ],
};
