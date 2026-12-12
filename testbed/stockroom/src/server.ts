import express, { type NextFunction, type Request, type Response } from 'express';
import { adminRouter } from './admin.ts';
import { authRouter, requireAuth, requireRole } from './auth.ts';
import { config } from './config.ts';
import { ordersRouter } from './orders.ts';
import { productsRouter } from './products.ts';
import { reportsRouter } from './reports.ts';

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.use(authRouter);
app.use(productsRouter);
app.use('/orders', requireAuth, ordersRouter);
app.use('/admin', requireAuth, requireRole('admin'), adminRouter, reportsRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'not found' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

app.listen(config.port, () => {
  console.log(`stockroom listening on port ${config.port}`);
});
