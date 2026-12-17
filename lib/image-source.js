/**
 * Skip Next.js image optimization only for Google Drive-hosted images.
 *
 * Client components evaluate this public flag at build time. Bypass is enabled
 * by default; only the literal value "false" disables it.
 */
export function shouldUnoptimizeDriveImage(src) {
  if (process.env.NEXT_PUBLIC_DRIVE_IMAGES_UNOPTIMIZED === 'false') return false;
  if (typeof src !== 'string' || !src) return false;

  try {
    return new URL(src).hostname === 'lh3.googleusercontent.com';
  } catch {
    return false;
  }
}
