import { PrismaClient, Prisma } from '@prisma/client';
import { Transaction } from '@domain/entities/transaction';
import { TransactionStatus } from '@domain/enums/transaction-status';
import { PaymentMethod } from '@domain/enums/payment-method';
import {
    TransactionRepository,
} from '@application/interfaces/transaction-repository';
import { TransactionContext } from '@application/interfaces/unit-of-work';

type PrismaTransactionRow = {
    id: string;
    orderId: string;
    status: string;
    method: string;
    amount: Prisma.Decimal;
    gatewayTransactionId: string;
    createdAt: Date;
    updatedAt: Date;
};

function toDomain(row: PrismaTransactionRow): Transaction {
    return Transaction.restore({
        id: row.id,
        orderId: row.orderId,
        status: row.status as TransactionStatus,
        method: row.method as PaymentMethod,
        amount: row.amount.toNumber(),
        gatewayTransactionId: row.gatewayTransactionId,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}

export class PrismaTransactionRepository implements TransactionRepository {
    constructor(private readonly prisma: PrismaClient) { }

    async create(transaction: Transaction, ctx?: TransactionContext): Promise<void> {
        const client = (ctx as Prisma.TransactionClient) ?? this.prisma;
        const props = transaction.toJSON();

        await client.transaction.create({
            data: {
                id: props.id,
                orderId: props.orderId,
                status: props.status,
                method: props.method,
                amount: props.amount,
                gatewayTransactionId: props.gatewayTransactionId,
                createdAt: props.createdAt,
                updatedAt: props.updatedAt,
            }
        });
    }


    async findByGatewayTransactionId(gatewayTransactionId: string): Promise<Transaction | null> {
        const row = await this.prisma.transaction.findUnique({
            where: { gatewayTransactionId },
        });
        return row ? toDomain(row) : null;
    }

    async updateStatusIfPending(
        transactionId: string,
        newStatus: TransactionStatus,
        ctx: TransactionContext,
    ): Promise<{ updated: boolean }> {
        const client = ctx as Prisma.TransactionClient;

        const result = await client.transaction.updateMany({
            where: { id: transactionId, status: 'PENDING' },
            data: { status: newStatus, updatedAt: new Date() },
        });

        return { updated: result.count > 0 };
    }
}