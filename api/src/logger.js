import pino from 'pino';
import pm2 from './pm2.js';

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
    const result = await resolve(root, args, context, info);
    const durationMs = Math.round(performance.now() - startedAt);
    if (!info.path.prev) {
      queryLogger.info({ ...metadata, durationMs }, 'GraphQL root field completed');
    }

    return result;
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    queryLogger.error({ err, ...metadata, durationMs }, 'GraphQL resolver failed');
    throw err;
  }
};

const NODE_ENV = process.env.LOG_LEVEL || pm2.NODE_ENV || 'dev';
const LOG_LEVEL = process.env.LOG_LEVEL || pm2.LOG_LEVEL || 'info';

const logger = pino({
  level: LOG_LEVEL,
  transport: {
    targets: [
      {
        target: 'pino-pretty',
        level: 'trace',
        options: {
          destination: 1, // stdout: trace through warn
          translateTime: 'SYS:standard',
          colorize: NODE_ENV === 'dev' ? true : false,
        },
      },
      {
        target: 'pino-pretty',
        level: 'error',
        options: {
          destination: 2, // stderr: error and fatal
          translateTime: 'SYS:standard',
          colorize: NODE_ENV === 'dev' ? true : false,
        },
      },
    ],
    dedupe: true,
  },
});

const getLogger = (context) => logger.child({ context });

export default getLogger;
