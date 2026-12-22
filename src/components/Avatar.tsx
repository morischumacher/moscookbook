import Image from 'next/image';

/**
 * A person, as a round picture or as their initials.
 *
 * The initials are not a placeholder waiting to be replaced. Most people will
 * never upload anything, and an interface that looks unfinished without a
 * photograph is one that nags — so the fallback is a finished thing: the same
 * circle, the same size, with two letters in it.
 *
 * The colour comes from the name rather than from a palette, so one person is
 * the same colour everywhere and two people in a list are usually different
 * from each other. It is a hash, not a choice, which is what makes it stable
 * without anybody storing it.
 *
 * `size` is the drawn size in pixels; the file behind it is at most 512, and
 * `sizes` tells the image pipeline that so it does not fetch a large one to
 * paint a small circle. Every rendering is square and cropped to fill, because
 * a portrait in a circle that letterboxes is a person with their head cut off.
 */
export default function Avatar({
    name,
    url,
    size = 40,
}: {
    name: string | null;
    url: string | null;
    size?: number;
}) {
    const label = (name ?? '').trim();

    // First letters of the first two words: "Moritz Schumacher" → MS, "Anna" →
    // A. Split on whitespace rather than taking the first two characters,
    // because "Anna" should not read as "AN".
    const initials =
        label
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => [...part][0] ?? '')
            .join('')
            .toUpperCase() || '·';

    if (url) {
        return (
            <Image
                src={url}
                alt=""
                width={size}
                height={size}
                sizes={`${size}px`}
                className="shrink-0 rounded-round bg-surface object-cover"
                style={{ width: size, height: size }}
            />
        );
    }

    // Loop 2: initials in ink on the surface, with a hairline – one colour for everybody. The coloured circles (a
    // hue from the name) were badges in colour, which the momacher system does not have (skill §7). The letters
    // take a step of the system by the size of the circle.
    const step = size < 48 ? 'text-xs' : size < 80 ? 'text-base' : 'text-3xl';
    return (
        <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-round border border-control bg-surface font-semibold text-ink ${step}`}
            style={{ width: size, height: size }}
        >
            {initials}
        </span>
    );
}
