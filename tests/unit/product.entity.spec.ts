import { Product } from '@domain/entities/product';
import { InvalidStateError } from '@domain/errors/invalid-state-error';
import { ValidationError } from '@domain/errors/validation-error';

function makeProduct(overrides?: Partial<{ price: number }>) {
    return Product.create({
        id: 'product-1',
        name: 'Teclado mecânico',
        price: overrides?.price ?? 350,
    });
}

describe('Product entity', () => {
    it('nasce sempre como active: true', () => {
        const product = makeProduct();
        expect(product.active).toBe(true);
    });

    it('rejeita preço negativo na criação', () => {
        expect(() => makeProduct({ price: -1 })).toThrow(ValidationError);
    });

    it('permite preço zero (produto promocional/brinde)', () => {
        expect(() => makeProduct({ price: 0 })).not.toThrow();
    });

    describe('updatePrice', () => {
        it('atualiza o preço quando válido', () => {
            const product = makeProduct();
            product.updatePrice(400);
            expect(product.price).toBe(400);
        });

        it('rejeita atualização para preço negativo', () => {
            const product = makeProduct();
            expect(() => product.updatePrice(-10)).toThrow(ValidationError);
        });
    });

    describe('activate / deactivate', () => {
        it('deactivate() torna o produto inativo', () => {
            const product = makeProduct();
            product.deactivate();
            expect(product.active).toBe(false);
        });

        it('activate() reverte a desativação', () => {
            const product = makeProduct();
            product.deactivate();
            product.activate();
            expect(product.active).toBe(true);
        });
    });

    describe('assertCanBeSold', () => {
        it('não lança erro para produto ativo', () => {
            const product = makeProduct();
            expect(() => product.assertCanBeSold()).not.toThrow();
        });

        it('lança InvalidStateError para produto inativo', () => {
            const product = makeProduct();
            product.deactivate();
            expect(() => product.assertCanBeSold()).toThrow(InvalidStateError);
        });
    });
});