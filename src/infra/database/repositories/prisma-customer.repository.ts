import { PrismaClient, Prisma } from '@prisma/client';
import { Customer } from '@domain/entities/customer';
import { CustomerRepository } from '@application/interfaces/customer-repository';
import { TransactionContext } from '@application/interfaces/unit-of-work';

type PrismaCustomerRow = {
    id: string;
    name: string;
    email: string;
    document: string;
    createdAt: Date;
};

function toDomain(row: PrismaCustomerRow): Customer {
    return Customer.restore({
        id: row.id,
        name: row.name,
        email: row.email,
        document: row.document,
        createdAt: row.createdAt,
    });
}

export class PrismaCustomerRepository implements CustomerRepository {
    constructor(private readonly prisma: PrismaClient) { }

    async create(customer: Customer, ctx?: TransactionContext): Promise<void> {
        const client = (ctx as Prisma.TransactionClient) ?? this.prisma;
        const props = customer.toJSON();

        await client.customer.create({
            data: {
                id: props.id,
                name: props.name,
                email: props.email,
                document: props.document,
                createdAt: props.createdAt,
            },
        });
    }

    async findByDocument(document: string, ctx?: TransactionContext): Promise<Customer | null> {
        const client = (ctx as Prisma.TransactionClient) ?? this.prisma;
        const row = await client.customer.findUnique({
            where: { document },
        });
        return row ? toDomain(row) : null;
    }
}
