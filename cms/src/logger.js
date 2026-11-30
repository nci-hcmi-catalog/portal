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

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      translateTime: 'SYS:standard',
      colorize: true,
    },
  },
});

const getLogger = (context) => logger.child({ context });

export default getLogger;
