import { dataStream } from '@overture-stack/arranger-graphql-router/download';
import { getAllData } from '@overture-stack/arranger-graphql-router/utils';
import bodyParser from 'body-parser';
import express from 'express';
import expressSanitizer from 'express-sanitizer';
import JSZip from 'jszip';
import map from 'map-stream';
import through2 from 'through2';

import getLogger from './logger.js';

const logger = getLogger('dataExport');

const dataExportRouter = express.Router();
const VARIANT_TYPES = {
  clinical: 'clinical',
  histopathological: 'histopathological biomarker',
  genomic: 'genomic_sequencing',
};
const CLINICAL_COLUMNS = [
  'name',
  'genes',
  'type',
  'category',
  'assessment_type',
  'expression_level',
];

dataExportRouter.use(bodyParser.urlencoded({ extended: true }));
dataExportRouter.use(expressSanitizer());

dataExportRouter.post('/models', async (req, res) => {
  try {
    // sanitize user input
    const params = req.body.params || '{}';
    const sanitizedParams = req.sanitize(params);
    const decodedParams = getParamsObj(decodeLessThanGreaterThan(sanitizedParams));
    const { sqon } = decodedParams?.files?.[0] || { sqon: {} };
    logger.debug(`params: ${JSON.stringify(decodedParams)}`);

    const genomicVariantData = {};
    const clinicalVariantData = {};

    const startTime = performance.now();

    /**
     * Collect Variant Data for all models, filtered by sqon
     *
     * We can get a stream from arranger using the getAllData method and then can store the variant data for each model
     * for future processing.
     */
    const allDataStream = await getAllData({
      sqon,
      maxRows: 100,
      ctx: req.context,
    });
    const collectVariantData = through2.obj(function ({ hits }, enc, callback) {
      hits.forEach((model) => {
        if (model?.genomic_variants && model?.genomic_variants.length > 0) {
          genomicVariantData[model.name] = model.genomic_variants;
        }
        if (model?.variants && model?.variants.length > 0) {
          clinicalVariantData[model.name] = model.variants;
        }
      });
      logger.debug(`allData pipe`);
      callback(null, '');
    });
    await new Promise((resolve, reject) => {
      allDataStream
        .pipe(collectVariantData)
        .on('finish', () => resolve(undefined))
        .on('error', reject);
    });
    /**
     * Use Arranger's download tool dataStream to fetch the tsv for the search table
     */
    const { output } = await dataStream({
      params: decodedParams,
      ctx: req.context,
    });
    const models = [];

    const modelsTsv = await new Promise((resolve, reject) => {
      const tsvData = [];
      let firstRow = true;
      output
        .pipe(
          map((dataRow, cb) => {
            // Add model to our list
            if (firstRow) {
              firstRow = false;
            } else {
              const modelId = dataRow.split('\t')[0];
              models.push(modelId);
            }

            tsvData.push(dataRow);
            cb(null, `${dataRow}`);
          }),
        )
        .on('error', (err) => {
          reject(err);
        })
        .on('end', () => {
          // Use empty string in .join('') to prevent commas at the start of every line in the TSV
          resolve(tsvData.join(''));
        });
    }).catch((err) => {
      logger.error(`Error processing downlaod TSV data stream from arranger: ${err}`);
      return res.status(500).send(err);
    });

    /**
     * Build a zip file that includes the search table TSV file, and then add folders for each model with variant data
     */
    const zip = new JSZip();
    zip.file('model-table.tsv', modelsTsv);

    await Promise.all(
      models.map(async (modelId) => {
        // Get Clinical and Somatic variants for the model
        const clinicalVariants = await buildVariantTsv(
          clinicalVariantData[modelId],
          VARIANT_TYPES.clinical,
        );
        const genomicVariants = await buildVariantTsv(
          genomicVariantData[modelId],
          VARIANT_TYPES.genomic,
        );
        if (clinicalVariants || genomicVariants) {
          const modelFolder = zip.folder(modelId);
          !!clinicalVariants && modelFolder?.file(`clinical-${modelId}.tsv`, clinicalVariants);
          !!genomicVariants && modelFolder?.file(`somatic-${modelId}.tsv`, genomicVariants);
        }
      }),
    );

    // Return zipfile
    res.set('Content-Type', 'application/zip');
    res.set('Content-disposition', `attachment; filename=hcmi-models-export.zip`);
    zip
      .generateNodeStream({ type: 'nodebuffer', streamFiles: true })
      .pipe(res)
      .on('error', (err) => {
        res.status(500).write(err);
        res.end();
      })
      .on('finish', () => {
        const durationMs = Math.round(performance.now() - startTime);
        logger.info({ durationMs }, 'Download completed');
      });
  } catch (error) {
    logger.error(error, 'Failure exporting model TSV');
    res.status(400).send(error.message || error.details || 'An unknown error occurred.');
  }
});

const buildVariantTsv = async (data, type) => {
  if (!data) {
    return null;
  } else {
    const keys = type === VARIANT_TYPES.clinical ? CLINICAL_COLUMNS : Object.keys(data[0]);
    const records = data.map((record) => {
      const row = [];
      keys.forEach((key) => {
        row.push(record[key]);
      });
      return row.join('\t');
    });
    const headerRow = keys.join('\t');
    const output = [headerRow, ...records].join('\n');
    return output;
  }
};

const getParamsObj = (params) => {
  const paramsObj = JSON.parse(params);
  return paramsObj;
};

const decodeLessThanGreaterThan = (sanitizedParams = '') => {
  return sanitizedParams.replace(/(&lt;)/g, '<').replace(/(&gt;)/g, '>');
};

export default dataExportRouter;
