import { PrismaClient, Prisma } from '@prisma/client';
import { UnitOfWork, TransactionContext } from '@application/interfaces/unit-of-work';

export class PrismaUnitOfWork implements UnitOfWork {
    constructor(private readonly prisma: PrismaClient) { }

    async run<T>(work: (ctx: TransactionContext) => Promise<T>): Promise<T> {
        return this.prisma.$transaction((tx: Prisma.TransactionClient) => work(tx));
    }
}