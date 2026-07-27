import { Transaction } from '@domain/entities/transaction';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { TransactionContext } from './unit-of-work';

export interface TransactionRepository {

    create(transaction: Transaction, ctx?: TransactionContext): Promise<void>;

    findByGatewayTransactionId(gatewayTransactionId: string): Promise<Transaction | null>;

    updateStatusIfPending(
        transactionId: string,
        newStatus: TransactionStatus,
        ctx: TransactionContext,
    ): Promise<{ updated: boolean }>;
}