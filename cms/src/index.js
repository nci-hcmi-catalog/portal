import 'babel-polyfill';
import bodyParser from 'body-parser';
import cors from 'cors';
import express from 'express';
import { serve as restify } from 'express-restify-mongoose';
import helmet from 'helmet';
import { Server } from 'http';
import methodOverride from 'method-override';
import mongoose from 'mongoose';
import pinoHttp from 'pino-http';

import pm2Config from './../pm2.config.js';

import isUserAuthorized, { USER_EMAIL, getLoggedInUser } from './helpers/authorizeUserAccess.js';
import {
  outputFn,
  postCreate,
  postUpdate,
  preModelDelete,
  preUpdate,
  validateUserRequest,
  validateYup,
} from './hooks.js';
import getLogger from './logger.js';
import {
  actionRouter,
  authRouter,
  bulkRouter,
  dictionaryRouter,
  healthRouter,
  imagesRouter,
  matchedModelsRouter as matchedModelsActionsRouter,
  publishRouter,
  templatesRouter,
  variantsRouter,
} from './routes/index.js';
import { data_sync_router } from './routes/sync-data.js';
import MatchedModels from './schemas/matchedModels.js';
import Model from './schemas/model.js';
import User from './schemas/user.js';

// Logging & Error Handling
const logger = getLogger('CMS root');
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  const statusCode = err?.statusCode || 500;
  logger.error(err);
  res.status(statusCode).json({
    status: 'error',
    message: err?.message || 'Internal Server Error',
  });
};

process.on('unhandledRejection', (reason, promise) => {
  const err = reason instanceof Error ? { err: reason } : { reason };
  logger.error(err, `Unhandled Rejection`, promise);
  process.exit(1);
});

process.on('uncaughtException', (err, origin) => {
  logger.error(err, 'Uncaught Exception', origin);
  process.exit(1);
});

// pm2 Env
const pm2Env = process.env.ENV;
if (!pm2Env) {
  throw new Error('No ENV value provided!');
}
const pm2ConfigGeneric =
  (pm2Config && pm2Config.apps && pm2Config.apps[0] && pm2Config.apps[0].env) || {};
const pm2ConfigForEnv =
  (pm2Config && pm2Config.apps && pm2Config.apps[0] && pm2Config.apps[0][`env_${pm2Env}`]) || {};
export const pm2 = { ...pm2ConfigGeneric, ...pm2ConfigForEnv };

// Express Server
const port = process.env.PORT || 8080;
const app = express();
const modelRouter = express.Router();
const matchedModelsRestifyRouter = express.Router();
const userRouter = express.Router();
app.use(
  pinoHttp({
    customProps: (req) => ({ user: getLoggedInUser(req).user_email }),
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    transport: {
      target: 'pino-pretty',
      options: {
        translateTime: 'SYS:standard',
        colorize: true,
      },
    },
  }),
);

// Connect to database
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/test');

// Configure server
app.use(helmet());
app.use(methodOverride());
app.use(cors());

// 20Mb needed when saving/publishing models with long variant lists.
//  Max observed has been 1.5Mb for ~2k variants, but this was set higher
//  to prevent support work later
app.use(bodyParser.json({ limit: '20mb' }));

// HealthRouter must be added before the declaration for isUserAuthorized filter
app.use('/api/v1/health', healthRouter);

if (process.env.AUTH_ENABLED !== 'false') {
  app.use(async (req, res, next) => {
    const authorized = await isUserAuthorized(req);
    if (!authorized) {
      logger.error(`Unauthorized Request: ${req.method}, ${req.url}, ${req.headers[USER_EMAIL]}`);
      return res.status(403).json({
        error: `${
          req.headers[USER_EMAIL] || 'Unknown user'
        } is not authorized to access this application.`,
      });
    }
    next();
  });
}

// configure endpoints
restify(modelRouter, Model, {
  preCreate: validateYup,
  postCreate,
  preUpdate,
  preDelete: preModelDelete,
  postUpdate: postUpdate,
  outputFn,
  idProperty: 'name',
});
restify(matchedModelsRestifyRouter, MatchedModels);
restify(userRouter, User, {
  preCreate: validateUserRequest,
  preUpdate: validateUserRequest,
});

app.use('/api/v1', data_sync_router);
app.use('/api/v1/action', actionRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/bulk', bulkRouter);
app.use('/api/v1/dictionary', dictionaryRouter);
app.use('/api/v1/genomic-variants', variantsRouter);
app.use('/api/v1/images', imagesRouter);
app.get('/api/v1/loggedInUser', (req, res) => {
  res.json(getLoggedInUser(req));
});
app.use(matchedModelsRestifyRouter);
app.use('/api/v1/matches', matchedModelsActionsRouter);
app.use(modelRouter);
app.use('/api/v1/publish', publishRouter);
app.use('/api/v1/templates', templatesRouter);
app.use(userRouter);
// Express Error Middleware must be last: https://expressjs.com/en/4x/guide/error-handling/
app.use(errorHandler);

// start app
const http = new Server(app);
http.listen(port, async () => {
  logger.info({ port }, `CMS Started!`);
});
