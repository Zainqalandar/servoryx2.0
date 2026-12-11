import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './configs/openapi';

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

// Swagger UI needs inline scripts/styles; remove only Helmet's CSP on this docs route.
app.use('/api-docs', (_request, response, next) => {
  response.removeHeader('Content-Security-Policy');
  next();
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.get('/api-docs.json', (_request, response) => {
  response.json(openApiDocument);
});

app.get('/api/test', (_request, response) => {
  response.json({ success: true, message: 'Servoryx local API is working.' });
});

app.use((_request, response) => {
  response.status(404).json({ success: false, message: 'Route not found.' });
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error(error);
  const databaseUnavailable = mongoose.connection.readyState !== 1;
  response.status(databaseUnavailable ? 503 : 500).json({
    success: false,
    message: databaseUnavailable ? 'Local MongoDB is unavailable.' : 'Internal server error.',
  });
};

app.use(errorHandler);
