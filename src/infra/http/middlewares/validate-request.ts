import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

export function validateRequest(schema: ZodSchema) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        try {
            req.body = schema.parse(req.body);
            next();
        } catch (err) {
            if (err instanceof ZodError) {
                next(Object.assign(new Error('Validation failed'), {
                    name: 'ValidationError',
                    statusCode: 400,
                    issues: err.issues,
                }));
                return;
            }
            next(err);
        }
    };
}
