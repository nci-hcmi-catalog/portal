import express from 'express';
import _ from 'lodash';

import getLogger from './logger.js';
import pm2 from './pm2.ts';
import getClient from './services/searchClient.ts';

const GENES_INDEX = 'genes';
const VARIANTS_INDEX = 'genomic_variants';

const logger = getLogger('geneSearchRouter');
const geneSearchRouter = express.Router();

const removeTroubleChars = (input) => {
  return input.replace(/[}"]/g, '');
};

geneSearchRouter.get('/gene', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      logger.error('Could not search genes, invalid query term provided:', q);
      res.status(400).send(`Could not search genes, no query term provided.`);
      return;
    }
    const query = {
      match: {
        search: {
          query: removeTroubleChars(q),
          operator: 'and',
        },
      },
    };

    const searchClient = getClient(pm2);
    const response = await searchClient.search({
      index: GENES_INDEX,
      body: { query },
    });
    const genes = _.get(response, 'body.hits.hits', []).map((i) => i._source);
    res.status(200).json({ genes });
  } catch (err) {
    logger.error('Failure performing gene search:', err);
    res.status(400).send(err.message || err.details || 'An unknown error occurred.');
  }
});

geneSearchRouter.get('/variant', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      logger.error('Could not search genomic variants, no query term provided:', q);
      res.status(400).send(`Could not search genomic variants, no query term provided.`);
      return;
    }
    const query = {
      match: {
        search: {
          query: removeTroubleChars(q),
          operator: 'and',
        },
      },
    };

    const searchClient = getClient(pm2);
    const response = await searchClient.search({
      index: VARIANTS_INDEX,
      body: { query },
    });
    const genes = _.get(response, 'body.hits.hits', []).map((i) => i._source);
    res.status(200).json({ genes });
  } catch (err) {
    logger.error('Failure performing genomic variants search:', err);
    res.status(500).send(err.message || err.details || 'An unknown error occurred.');
  }
});

export default geneSearchRouter;
