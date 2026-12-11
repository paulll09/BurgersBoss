// Christmas theme switch.
// It is a paid feature: the owner turns it on/off from the admin panel ("Novedades"),
// and it only works while the trial runs or once it is paid (see src/lib/premium.js).
// Preview it any time with `?navidad=1`, or force it off with `?navidad=0`.

export function isChristmasThemeActive(featureActive, search = globalThis.location?.search ?? '') {
    const override = new URLSearchParams(search).get('navidad');
    if (override === '1') return true;
    if (override === '0') return false;
    return featureActive;
}
