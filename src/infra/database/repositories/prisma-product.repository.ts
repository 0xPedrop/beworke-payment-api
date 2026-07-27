import { PrismaClient, Prisma } from '@prisma/client';
import { Product } from '@domain/entities/product';
import { ProductRepository } from '@application/interfaces/product-repository';

type PrismaProductRow = {
    id: string;
    name: string;
    price: Prisma.Decimal;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
};

function toDomain(row: PrismaProductRow): Product {
    return Product.restore({
        id: row.id,
        name: row.name,
        price: row.price.toNumber(),
        active: row.active,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    });
}

export class PrismaProductRepository implements ProductRepository {
    constructor(private readonly prisma: PrismaClient) { }

    async create(product: Product): Promise<Product> {
        const props = product.toJSON();
        const row = await this.prisma.product.create({
            data: {
                id: props.id,
                name: props.name,
                price: props.price,
                active: props.active,
                createdAt: props.createdAt,
                updatedAt: props.updatedAt,
            },
        });
        return toDomain(row);
    }

    async findById(id: string): Promise<Product | null> {
        const row = await this.prisma.product.findUnique({ where: { id } });
        return row ? toDomain(row) : null;
    }

    async findAll(onlyActive: boolean = false): Promise<Product[]> {
        const rows = await this.prisma.product.findMany({
            where: onlyActive ? { active: true } : undefined,
        });
        return rows.map(toDomain);
    }

    async update(product: Product): Promise<void> {
        const props = product.toJSON();
        await this.prisma.product.update({
            where: { id: props.id },
            data: {
                name: props.name,
                price: props.price,
                active: props.active,
                updatedAt: props.updatedAt,
            },
        });
    }
}
