import { Request, Response, NextFunction } from 'express';
import { AppError } from '@domain/errors/app-error';
import { logger } from '@infra/logger/logger';

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {

    if (err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err) {
        res.status(400).json({
            error: 'SyntaxError',
            message: 'Invalid JSON payload format',
        });
        return;
    }

    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: err.name,
            message: err.message,
        });
        return;
    }

    if (err.name === 'ValidationError') {
        const rawIssues = (err as any).issues;

        const formattedIssues = rawIssues
            ? rawIssues.map((issue: any) => ({
                field: issue.path.join('.'),
                message: issue.message
            }))
            : undefined;

        res.status(400).json({
            error: err.name,
            message: err.message,
            issues: formattedIssues,
        });
        return;
    }


    logger.error(err, 'Unhandled error');
    res.status(500).json({
        error: 'InternalServerError',
        message: 'An unexpected error occurred',
    });
}
