# SEOCHON WINTER JOURNAL — stamp assets

- `guide/`: 17 transparent PNGs, solid #D3D3D3 ink.
- `color/`: 17 transparent PNGs, one solid ink color each.
- Each image is 128 × 96 px, RGBA, with binary alpha (0 or 255). Paired files have identical ink masks and positions.
- Source: the latest two-column pixel-art stampbook mockup. Each stamp is cropped, paper removed and resampled to a common pixel scale. The colors are chosen to match the earlier single-ink color mockup visually. This is a raster extraction, not a redraw of lettering or illustrations.
- `manifest.json`: IDs, paths, labels, color values and dimensions. Paths are relative to this folder.
- CSS: `image-rendering: pixelated; object-fit: contain;` Use the same image element dimensions for both states, replacing `src` when collected.
