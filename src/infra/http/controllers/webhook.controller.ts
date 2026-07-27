import { Request, Response, NextFunction } from 'express';
import { ProcessWebhookUseCase } from '@application/use-cases/process-webhook.use-case';

export class WebhookController {
    constructor(private readonly processWebhookUseCase: ProcessWebhookUseCase) { }

    handle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const rawBody = req.body.toString('utf-8');
            const signatureHeader = req.headers['x-webhook-signature'] as string;

            if (!signatureHeader) {
                res.status(401).json({ error: 'Missing signature header' });
                return;
            }

            const result = await this.processWebhookUseCase.execute({ rawBody, signatureHeader });

            res.status(result.httpStatus).send();
        } catch (err) {
            next(err);
        }
    };
}
