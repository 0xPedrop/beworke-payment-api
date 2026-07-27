import express, { Application } from 'express';
import { errorHandler } from './middlewares/error-handler';
import { productRoutes } from './routes/product.routes';
import { orderRoutes } from './routes/order.routes';
import { webhookRoutes } from './routes/webhook.routes';
import { setupSwagger } from '../../docs/swagger';

const app: Application = express();

app.use('/webhooks', webhookRoutes);

app.use(express.json());

setupSwagger(app);

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/products', productRoutes);
app.use('/orders', orderRoutes);

app.use(errorHandler);

export { app };
