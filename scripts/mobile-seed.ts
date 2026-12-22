/**
 * What the phone check (scripts/mobile-check.mjs) needs in an empty database:
 * an admin, a member, a recipe with ingredients, and a shopping list with
 * lines on it. Run against the CI database after the migrations:
 *
 *   npx ts-node --transpile-only --project tests/tsconfig.json scripts/mobile-seed.ts
 *
 * Safe to run twice.
 */
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { newRecipeData } from '../src/lib/recipeRepo';
import { toStructuredIngredients } from '../src/lib/ingredientParts';
import { postSearchFields } from '../src/lib/searchText';

const prisma = new PrismaClient();
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';

async function user(email: string, name: string, admin: boolean) {
    const password = await bcrypt.hash(PASSWORD, 10);
    const now = new Date();
    return prisma.user.upsert({
        where: { email },
        update: {},
        create: { email, name, firstName: name, password, admin, emailVerifiedAt: now, avatarChosenAt: now },
        select: { id: true },
    });
}

async function main() {
    const admin = await user('admin@mobile.test', 'Ann', true);
    await user('member@mobile.test', 'Mia', false);
    // For scripts/e2e-auth.mjs: one account per flow, so a lockout or a switched-off password never
    // touches the accounts the phone check signs in with.
    await user('locked@mobile.test', 'Lou', false);
    await user('keys@mobile.test', 'Kai', false);
    await user('keyless@mobile.test', 'Kim', false);

    const existing = await prisma.recipe.findUnique({ where: { slug: 'laab-gai' }, select: { id: true } });
    if (!existing) {
        // As every writer of a recipe: with its search columns (lib/recipeRepo).
        await prisma.recipe.create({
            data: newRecipeData({
                slug: 'laab-gai',
                title: 'Laab Gai',
                description: 'Ein scharfer, säuerlicher Hähnchensalat aus dem Nordosten Thailands.',
                category: 'Main',
                categories: ['Main', 'Salad'],
                nationality: 'Thai',
                cuisines: ['Thai'],
                language: 'de',
                isDraft: false,
                imageUrls: [],
                instructions: '1. Röste den Klebreis ohne Fett goldbraun und mahle ihn fein.\n\n2. Gare das Hähnchen in etwas Brühe.\n\n3. Mische alles mit Limettensaft, Fischsauce und Kräutern.',
                servings: 2,
                prepMinutes: 30,
                cookMinutes: 30,
                ingredients: toStructuredIngredients([
                    { amount: '800 g', item: 'Hähnchenoberschenkel, gehackt' },
                    { amount: '4', item: 'Frühlingszwiebeln, in Ringen' },
                    { amount: '1 Bund', item: 'Koriander' },
                    { amount: '8 EL', item: 'Fischsauce' },
                    { amount: '8 EL', item: 'Limettensaft' },
                    { amount: '4', item: 'Kaffirlimettenblätter (optional)' },
                ]),
            }),
        });
    }

    let list = await prisma.shoppingList.findFirst({ where: { userId: admin.id, name: null }, select: { id: true } });
    if (!list) list = await prisma.shoppingList.create({ data: { userId: admin.id }, select: { id: true } });
    if ((await prisma.shoppingItem.count({ where: { listId: list.id } })) === 0) {
        await prisma.shoppingItem.createMany({
            data: [
                { listId: list.id, name: 'Frühlingszwiebeln', key: 'fruehlingszwiebel', measure: 'count:', amount: 4, aisle: 'produce', sources: ['Laab Gai'] },
                { listId: list.id, name: 'fermentierte, gesalzene Garnelen mit der salzigen Lauge', key: 'garnele', measure: 'volume', amount: 60, aisle: 'special', sources: ['Napa cabbage kimchi'] },
                { listId: list.id, name: 'Hähnchenoberschenkel', key: 'haehnchenoberschenkel', measure: 'mass', amount: 800, aisle: 'meat', sources: ['Laab Gai'] },
                { listId: list.id, name: 'Zucker', key: 'zucker', measure: 'spoon', amount: 30, aisle: 'basics', sources: [] },
            ],
        });
    }
    // A collection and a menu with something in them, so the checks see more than the empty state.
    const recipe = await prisma.recipe.findUnique({ where: { slug: 'laab-gai' }, select: { id: true } });
    // A rating, so the pictures show a rated recipe – a full oyster had never been seen before (Loop 2, 2026-12-22).
    if (recipe) {
        await prisma.rating.upsert({
            where: { userId_recipeId: { userId: admin.id, recipeId: recipe.id } },
            update: {},
            create: { userId: admin.id, recipeId: recipe.id, value: 4 },
        });
    }
    if (recipe && !(await prisma.collection.findUnique({ where: { slug: 'thai-abend' } }))) {
        await prisma.collection.create({
            data: {
                title: 'Thai-Abend',
                slug: 'thai-abend',
                description: 'Scharf, sauer, frisch – für einen Abend mit Freunden.',
                isPublic: true,
                recipes: { create: [{ recipeId: recipe.id, position: 0 }] },
            },
        });
    }
    if (recipe && !(await prisma.menu.findUnique({ where: { slug: 'sommerabend' } }))) {
        await prisma.menu.create({
            data: {
                title: 'Sommerabend',
                slug: 'sommerabend',
                occasion: 'Grillen im Garten',
                guests: 6,
                items: {
                    create: [
                        { position: 0, course: 'Hauptgang', recipeId: recipe.id, title: 'Laab Gai' },
                        { position: 1, course: 'Dessert', title: 'Mango mit Klebreis', description: 'Reife Mango, Kokosmilch.' },
                    ],
                },
            },
        });
    }
    // A published blog entry, so the blog is seen with something in it (D2 B3).
    if (!(await prisma.post.findUnique({ where: { slug: 'ein-abend-mit-laab-gai' } }))) {
        const title = 'Ein Abend mit Laab Gai';
        const body = 'Viel Minze, viel Limette, und der geröstete Reis kommt erst ganz zum Schluss dazu.\n\nDazu passt Klebreis.';
        await prisma.post.create({
            data: {
                title,
                slug: 'ein-abend-mit-laab-gai',
                body,
                ...postSearchFields({ title, body }),
                publishedAt: new Date('2026-06-21T18:00:00Z'),
                ...(recipe ? { recipes: { create: [{ recipeId: recipe.id, position: 0 }] } } : {}),
            },
        });
    }
    console.log('mobile seed: ready');
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
