import Fastify, { type FastifyError } from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { ZodError } from 'zod';
import { STATUS_CODES } from 'node:http';
import { config } from './config.js';
import { authRoutes } from './routes/auth.js';
import { timeEntryRoutes } from './routes/timeEntries.js';
import { breakRoutes } from './routes/breaks.js';
import { shiftRoutes } from './routes/shifts.js';
import { employeeRoutes } from './routes/employees.js';
import { reportRoutes } from './routes/reports.js';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: config.CORS_ORIGIN.split(','),
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
});

await app.register(multipart, { limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

app.setErrorHandler((error: FastifyError | ZodError, _req, reply) => {
  if (error instanceof ZodError) {
    const message = error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return reply
      .status(400)
      .send({ statusCode: 400, error: 'Bad Request', message });
  }
  const statusCode =
    error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
  if (statusCode >= 500) app.log.error(error);
  return reply.status(statusCode).send({
    statusCode,
    error: STATUS_CODES[statusCode] ?? 'Error',
    message: statusCode >= 500 ? 'Something went wrong' : error.message,
  });
});

app.setNotFoundHandler((_req, reply) =>
  reply
    .status(404)
    .send({ statusCode: 404, error: 'Not Found', message: 'Route not found' }),
);

app.get('/health', async () => ({ ok: true }));

await app.register(authRoutes, { prefix: '/auth' });
await app.register(timeEntryRoutes, { prefix: '/time-entries' });
await app.register(breakRoutes, { prefix: '/breaks' });
await app.register(shiftRoutes, { prefix: '/shifts' });
await app.register(employeeRoutes, { prefix: '/employees' });
await app.register(reportRoutes, { prefix: '/reports' });
await app.listen({ port: config.PORT, host: '0.0.0.0' });