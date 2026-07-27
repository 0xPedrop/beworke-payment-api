import { Customer } from '@domain/entities/customer';
import { ValidationError } from '@domain/errors/validation-error';

function makeCustomer(overrides?: Partial<{ name: string; document: string }>) {
    return Customer.create({
        id: 'customer-1',
        name: overrides?.name ?? 'José Silva',
        email: 'jose@email.com',
        document: overrides?.document ?? '12345678900',
    });
}

describe('Customer entity', () => {
    it('cria um cliente válido', () => {
        const customer = makeCustomer();
        expect(customer.name).toBe('José Silva');
        expect(customer.document).toBe('12345678900');
    });

    it('remove formatação do document (pontos e traço)', () => {
        const customer = makeCustomer({ document: '123.456.789-00' });
        expect(customer.document).toBe('12345678900');
    });

    it('rejeita nome vazio ou só espaços', () => {
        expect(() => makeCustomer({ name: '' })).toThrow(ValidationError);
        expect(() => makeCustomer({ name: '   ' })).toThrow(ValidationError);
    });

    it('rejeita document com menos de 11 dígitos', () => {
        expect(() => makeCustomer({ document: '123' })).toThrow(ValidationError);
    });

    it('rejeita document com letras', () => {
        expect(() => makeCustomer({ document: '1234567890a' })).toThrow(ValidationError);
    });

    it('updateContactInfo atualiza nome e email', () => {
        const customer = makeCustomer();
        customer.updateContactInfo('José S. Silva', 'jose.novo@email.com');
        expect(customer.name).toBe('José S. Silva');
        expect(customer.email).toBe('jose.novo@email.com');
    });

    it('updateContactInfo rejeita nome vazio', () => {
        const customer = makeCustomer();
        expect(() => customer.updateContactInfo('', 'jose@email.com')).toThrow(ValidationError);
    });
});