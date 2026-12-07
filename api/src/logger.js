import pino from 'pino';

import pm2 from './pm2.ts';

export const getErrorLogger = (errorLogger) => (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  const statusCode = err?.statusCode || 500;
  errorLogger.error(err);
  const message = statusCode >= 500 ? 'Internal Server Error' : err?.message;
  res.status(statusCode).json({
    status: 'error',
    message,
  });
};

export const getQueryLogger = (queryLogger) => async (resolve, root, args, context, info) => {
  const startedAt = performance.now();
  const metadata = {
    requestId: context.requestId,
    operationName: info.operation.name?.value ?? 'anonymous',
    operationType: info.operation.operation,
    fieldName: info.fieldName,
  };

  try {
    return await resolve(root, args, context, info);
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    queryLogger.error({ err, ...metadata, durationMs }, 'GraphQL resolver failed');
    throw err;
  }
};

const NODE_ENV = process.env.NODE_ENV || pm2.NODE_ENV || 'dev';
const LOG_LEVEL = process.env.LOG_LEVEL || pm2.LOG_LEVEL || 'info';

const isDev = NODE_ENV === 'dev';
const target = isDev ? 'pino-pretty' : 'pino/file';
const prettyOptions = isDev ? { colorize: true, translateTime: 'SYS:standard' } : {};

const logger = pino({
  level: LOG_LEVEL,
  transport: {
    targets: [
      {
        target,
        level: 'trace',
        options: {
          destination: 1, // stdout: trace through warn
          ...prettyOptions,
        },
      },
      {
        target,
        level: 'error',
        options: {
          destination: 2, // stderr: error and fatal
          ...prettyOptions,
        },
      },
    ],
    dedupe: true,
  },
});

const getLogger = (context) => logger.child({ context });

export default getLogger;
