require('dotenv').config();

const db = require('../config/db');
const userService = require('../user/user.service');
const { Author, Book, Category, Loan, Reader, User } = require('../models');

db.options.logging = false;

const categoryData = [
    { name: 'terror', description: 'Indicado para maiores de 18+' },
    { name: 'Romance', description: 'Narrativas sobre relacionamentos e emoções' },
    { name: 'Ficção científica', description: 'Histórias de ciência, tecnologia e futuros possíveis' },
    { name: 'Fantasia', description: 'Obras com mundos mágicos e elementos imaginários' }
];

const authorData = [
    { name: 'Machado de Assis', nationality: 'Brasileira', birthDate: '1839-06-21' },
    { name: 'George Orwell', nationality: 'Britânica', birthDate: '1903-06-25' },
    { name: 'J. R. R. Tolkien', nationality: 'Britânica', birthDate: '1892-01-03' }
];

const bookData = [
    { title: 'Dom Casmurro', isbn: '978-85-359-0277-5', year: 1899, totalCopies: 3, category: 'Romance', authors: ['Machado de Assis'] },
    { title: 'Memórias Póstumas de Brás Cubas', isbn: '978-85-359-0278-2', year: 1881, totalCopies: 2, category: 'Romance', authors: ['Machado de Assis'] },
    { title: '1984', isbn: '978-85-359-0279-9', year: 1949, totalCopies: 4, category: 'Ficção científica', authors: ['George Orwell'] },
    { title: 'A Revolução dos Bichos', isbn: '978-85-359-0280-5', year: 1945, totalCopies: 3, category: 'Ficção científica', authors: ['George Orwell'] },
    { title: 'O Senhor dos Anéis', isbn: '978-85-359-0281-2', year: 1954, totalCopies: 5, category: 'Fantasia', authors: ['J. R. R. Tolkien'] }
];

const readerData = [
    { name: 'Leitor Teste - Empréstimos Vencidos', cpf: '90000000001', email: null, phone: null },
    { name: 'Ana Souza - Teste', cpf: '00000000001', email: 'ana.souza@example.invalid', phone: null },
    { name: 'Bruno Lima - Teste', cpf: '00000000002', email: 'bruno.lima@example.invalid', phone: null },
    { name: 'Carla Mendes - Teste', cpf: '00000000003', email: 'carla.mendes@example.invalid', phone: null }
];

const overdueLoanBooks = [
    '978-85-359-0278-2',
    '978-85-359-0279-9'
];

async function seedDemo() {
    await db.sync();
    await userService.ensureInitialAdmin();

    const admin = await User.findOne({ where: { email: 'admin@biblioteca.com' } });
    if (!admin) {
        throw new Error('O usuário administrador não foi encontrado após a inicialização.');
    }

    await db.transaction(async (transaction) => {
        const categories = new Map();
        for (const data of categoryData) {
            let category = await Category.findOne({
                where: { name: data.name },
                transaction
            });

            if (data.name === 'Ficção científica') {
                const legacyCategory = await Category.findOne({
                    where: { name: 'Fic\uFFFD\uFFFDo cient\uFFFdfica' },
                    transaction
                });
                if (legacyCategory) {
                    if (category) {
                        await Book.update(
                            { categoryId: category.id },
                            { where: { categoryId: legacyCategory.id }, transaction }
                        );
                        await legacyCategory.destroy({ transaction });
                    } else {
                        category = legacyCategory;
                    }
                }
            }

            if (!category) {
                [category] = await Category.findOrCreate({
                    where: { name: data.name },
                    defaults: data,
                    transaction
                });
            } else if (category.description !== data.description || category.name !== data.name) {
                await category.update(data, { transaction });
            }
            categories.set(category.name, category);
        }

        const authors = new Map();
        for (const data of authorData) {
            const [author] = await Author.findOrCreate({
                where: { name: data.name },
                defaults: data,
                transaction
            });
            if (author.nationality !== data.nationality || author.birthDate !== data.birthDate) {
                await author.update(data, { transaction });
            }
            authors.set(author.name, author);
        }

        const books = new Map();
        for (const data of bookData) {
            const category = categories.get(data.category);
            if (!category) throw new Error(`Categoria não encontrada: ${data.category}`);

            const [book] = await Book.findOrCreate({
                where: { isbn: data.isbn },
                defaults: {
                    title: data.title,
                    isbn: data.isbn,
                    year: data.year,
                    totalCopies: data.totalCopies,
                    availableCopies: data.totalCopies,
                    categoryId: category.id
                },
                transaction
            });

            if (
                book.title !== data.title
                || book.year !== data.year
                || book.categoryId !== category.id
            ) {
                await book.update({
                    title: data.title,
                    year: data.year,
                    categoryId: category.id
                }, { transaction });
            }

            const bookAuthors = data.authors.map((name) => {
                const author = authors.get(name);
                if (!author) throw new Error(`Autor não encontrado: ${name}`);
                return author;
            });
            await book.addAuthors(bookAuthors, { transaction });
            books.set(data.isbn, book);
        }

        const readers = new Map();
        for (const data of readerData) {
            const [reader] = await Reader.findOrCreate({
                where: { cpf: data.cpf },
                defaults: data,
                transaction
            });
            if (
                reader.name !== data.name
                || reader.email !== data.email
                || reader.phone !== data.phone
            ) {
                await reader.update(data, { transaction });
            }
            readers.set(data.cpf, reader);
        }

        const testReader = readers.get('90000000001');
        const loanDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
        const dueDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        for (const isbn of overdueLoanBooks) {
            const book = books.get(isbn);
            if (!book) throw new Error(`Livro de demonstração não encontrado: ${isbn}`);

            const existingLoan = await Loan.findOne({
                where: { bookId: book.id, readerId: testReader.id, userId: admin.id },
                transaction
            });

            if (existingLoan) {
                if (!existingLoan.returnDate && existingLoan.dueDate >= new Date()) {
                    await existingLoan.update(
                        { loanDate, dueDate, status: 'ATRASADO' },
                        { transaction }
                    );
                }
                continue;
            }

            if (book.availableCopies <= 0) {
                throw new Error(`Não há exemplares disponíveis para o livro: ${book.title}`);
            }

            await Loan.create({
                bookId: book.id,
                readerId: testReader.id,
                userId: admin.id,
                loanDate,
                dueDate,
                status: 'ATRASADO'
            }, { transaction });
            await book.update(
                { availableCopies: book.availableCopies - 1 },
                { transaction }
            );
        }
    });

    console.log('Dados de demonstração criados ou já existentes.');
}

seedDemo()
    .catch((error) => {
        console.error('Falha ao criar os dados de demonstração:', error);
        process.exitCode = 1;
    })
    .finally(() => db.close());
