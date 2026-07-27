import { PrismaClient, Prisma } from '@prisma/client';
import { Order } from '@domain/entities/order';
import { OrderItem } from '@domain/entities/order-item';
import { OrderStatus } from '@domain/enums/order-status';
import { OrderRepository } from '@application/interfaces/order-repository';
import { TransactionContext } from '@application/interfaces/unit-of-work';

type PrismaOrderRow = Prisma.OrderGetPayload<{ include: { items: true } }>;

function toDomain(row: PrismaOrderRow): Order {
    const items = row.items.map((item) =>
        OrderItem.create({
            id: item.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice.toNumber(),
        }),
    );

    return Order.restore({
        id: row.id,
        customerId: row.customerId,
        status: row.status as OrderStatus,
        totalAmount: row.totalAmount.toNumber(),
        items,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}

export class PrismaOrderRepository implements OrderRepository {
    constructor(private readonly prisma: PrismaClient) { }

    async create(order: Order, ctx?: TransactionContext): Promise<void> {
        const client = (ctx as Prisma.TransactionClient) ?? this.prisma;
        const props = order.toJSON();

        await client.order.create({
            data: {
                id: props.id,
                customerId: props.customerId,
                status: props.status,
                totalAmount: props.totalAmount,
                createdAt: props.createdAt,
                updatedAt: props.updatedAt,
                items: {
                    create: props.items.map(item => {
                        const itemProps = item.toJSON();
                        return {
                            productId: itemProps.productId,
                            quantity: itemProps.quantity,
                            unitPrice: itemProps.unitPrice,
                        };
                    })
                }
            }
        });
    }


    async findById(id: string, ctx?: TransactionContext): Promise<Order | null> {
        const client = (ctx as Prisma.TransactionClient) ?? this.prisma;
        const row = await client.order.findUnique({
            where: { id },
            include: { items: true },
        });
        return row ? toDomain(row) : null;
    }

    async updateStatus(id: string, status: OrderStatus, ctx: TransactionContext): Promise<void> {
        const client = ctx as Prisma.TransactionClient;
        await client.order.update({
            where: { id },
            data: { status, updatedAt: new Date() },
        });
    }
}