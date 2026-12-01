import pino from 'pino';

export const getErrorLogger = (errorLogger) => (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  const statusCode = err?.statusCode || 500;
  errorLogger.error(err);
  res.status(statusCode).json({
    status: 'error',
    message: err?.message || 'Internal Server Error',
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

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    targets: [
      {
        target: 'pino-pretty',
        level: 'trace',
        options: {
          destination: 1, // stdout: trace through warn
          translateTime: 'SYS:standard',
          colorize: true,
        },
      },
      {
        target: 'pino-pretty',
        level: 'error',
        options: {
          destination: 2, // stderr: error and fatal
          translateTime: 'SYS:standard',
          colorize: true,
        },
      },
    ],
    dedupe: true,
    options: {
      translateTime: 'SYS:standard',
      colorize: true,
    },
  },
});

const getLogger = (context) => logger.child({ context });

export default getLogger;
