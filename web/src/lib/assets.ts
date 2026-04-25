export function resolveAssetUrl(asset: string | { src?: string } | null | undefined) {
  if (!asset) return "";
  if (typeof asset === "string") return asset;
  return asset.src || "";
}
