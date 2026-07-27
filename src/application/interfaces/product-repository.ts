import { Product } from '@domain/entities/product';

export interface ProductRepository {
    create(product: Product): Promise<Product>;
    findById(id: string): Promise<Product | null>;
    findAll(onlyActive?: boolean): Promise<Product[]>;
    update(product: Product): Promise<void>;
}
