import { AppError } from './app-error';

export class InvalidStateError extends AppError {
    constructor(message: string) {
        super(message, 409);
    }
}