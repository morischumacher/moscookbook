import { NextResponse } from 'next/server';
import { z } from 'zod';
import { route } from '@/lib/route';
import { packageSchema } from '@/lib/giftPackage';
import { layPackage } from '@/lib/giftPackageDb';
import { getSiteUrl } from '@/lib/siteUrl';
import { qrUrl } from '@/lib/qrLink';

/**
 * Lays a package into the cookbook: collections, their recipes, a share link
 * and a QR code each (LOOP-3, lib/giftPackageDb). Admin only.
 *
 * The file is checked here again, whatever the page already checked: the
 * page runs in a browser, and this is what writes.
 */
const body = z.object({
    package: packageSchema,
    /** "<collection key>.<entry index>" → id of a recipe already in the cookbook. */
    picks: z.record(z.string().max(80), z.number().int().positive()).default({}),
});

export const POST = route({ access: 'admin', body, label: 'Laying a package' }, async ({ body: { package: pack, picks } }) => {
    const laid = await layPackage(pack, picks);
    const site = getSiteUrl();
    return NextResponse.json({
        recipesCreated: laid.recipesCreated,
        collections: laid.collections.map((collection) => ({
            ...collection,
            qrUrl: collection.qrCode ? qrUrl(site, collection.qrCode) : null,
        })),
    });
});
