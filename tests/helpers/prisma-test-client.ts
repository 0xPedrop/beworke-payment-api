import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const testDatabaseUrl =
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/payments_db_test?schema=public';

const adapter = new PrismaPg({ connectionString: testDatabaseUrl });

export const prismaTest = new PrismaClient({ adapter });

export async function cleanDatabase() {
    await prismaTest.$transaction([
        prismaTest.webhookEvent.deleteMany(),
        prismaTest.transaction.deleteMany(),
        prismaTest.orderItem.deleteMany(),
        prismaTest.order.deleteMany(),
        prismaTest.customer.deleteMany(),
        prismaTest.product.deleteMany(),
        prismaTest.idempotencyKey.deleteMany(),
    ]);
}