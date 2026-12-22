/**
 * What the QR dialog offers, in one place, so the dialog and `check:qr`
 * cannot drift apart: every size offered here is read back there.
 */

/** Printed widths in centimetres. Below 3 cm the hard read test is not passed reliably. */
export const QR_SIZES_CM = [3, 5, 8] as const;
export type QrSizeCm = (typeof QR_SIZES_CM)[number];

export const QR_FORMS = ['label', 'plain'] as const;
export type QrForm = (typeof QR_FORMS)[number];

/** Pixels per centimetre of the downloaded PNG: 8 cm come out at 1600 px, 3 cm at 1200 px at least. */
export function pngWidth(cm: QrSizeCm): number {
    return Math.max(1200, cm * 200);
}
