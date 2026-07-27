import { PaymentMethod } from '@domain/enums/payment-method';
import { TransactionStatus } from '@domain/enums/transaction-status';

export interface ProcessPaymentInput {
    gatewayTransactionId: string;
    amount: number;
    method: PaymentMethod;
}

export interface PaymentGateway {
    processPayment(input: ProcessPaymentInput): Promise<TransactionStatus>;
}
