import pino from 'pino';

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
