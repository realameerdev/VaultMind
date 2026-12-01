import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import {join} from 'node:path';
import {getBackendConfig} from './backend/config/env';
import {apiRouter} from './backend/routes/api.routes';
import {logger} from './backend/utils/logger';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({limit: '1mb'}));

const angularApp = new AngularNodeAppEngine();

// Mount modular backend API routes under /api
app.use('/api', apiRouter);

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const cfg = getBackendConfig();
  app.listen(cfg.port, (error) => {
    if (error) {
      throw error;
    }

    logger.info('server', `VaultMind Express server listening on port ${cfg.port}`, {
      rpcConfigured: cfg.isRpcConfigured,
      aiConfigured: Boolean(cfg.geminiApiKey),
      coingeckoPlan: cfg.coingeckoPlan,
    });
  });
}

export const reqHandler = createNodeRequestHandler(app);
