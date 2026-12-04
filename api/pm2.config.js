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
        NODE_ENV: 'dev',
        DISABLE_GRAPHQL_INTROSPECTION: false,
        ES_URL: 'http://ncias-d2019-v:9200',
        LOG_LEVEL: 'debug',
      },
      env_staging: {
        NODE_ENV: 'staging',
        DISABLE_GRAPHQL_INTROSPECTION: true,
        ES_URL: 'http://es.hcmi.cancercollaboratory.org:9200',
        LOG_LEVEL: 'info',
      },
      env_prd: {
        NODE_ENV: 'production',
        DISABLE_GRAPHQL_INTROSPECTION: true,
        ES_URL: 'http://es.hcmi.cancercollaboratory.org:9200',
        LOG_LEVEL: 'info',
      },
    },
  ],
};
