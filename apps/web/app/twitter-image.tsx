import { OG_IMAGE_ALT, renderOgImage } from "@/lib/og-image";

export const alt = OG_IMAGE_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return renderOgImage();
}
