/**
 * The one part of `qrcode` the cookbook uses: the encoder core, which turns a
 * text into the matrix of modules and draws nothing. Drawing is ours
 * (lib/qrSvg). The package ships no declarations, and its renderers (canvas,
 * PNG, terminal) are not imported, so neither are their types.
 */
declare module 'qrcode/lib/core/qrcode' {
    interface BitMatrix {
        size: number;
        data: Uint8Array;
        get(row: number, col: number): number | boolean;
    }

    interface QRCodeSymbol {
        modules: BitMatrix;
        version: number;
        maskPattern: number;
    }

    export function create(text: string, options: { errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' }): QRCodeSymbol;
}
