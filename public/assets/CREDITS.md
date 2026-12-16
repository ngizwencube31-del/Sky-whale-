# Asset credits

Every byte of third-party art in this folder is **CC0 1.0 Universal** (public
domain dedication — see `LICENSE-CC0.txt`). Originals come from
[Poly Haven](https://polyhaven.com) and were pulled as 1k downloads from the
`zuujis-cc0/polyhaven-*` mirrors on GitHub. Each file was verified byte-for-byte
(size + SHA-256) against the mirror's `MANIFEST.tsv` before being committed.

| File | Poly Haven asset | Upstream path |
| --- | --- | --- |
| `hdri/studio.hdr` | Studio Small 03 | `studio_small_03/studio_small_03_1k.hdr` |
| `hdri/neon.hdr` | Neon Photo Studio | `neon_photostudio/neon_photostudio_1k.hdr` |
| `materials/fabric/normal.jpg` | Cotton Jersey | `cotton_jersey/1k/cotton_jersey_nor_gl_1k.jpg` |
| `materials/fabric/arm.jpg` | Cotton Jersey | `cotton_jersey/1k/cotton_jersey_arm_1k.jpg` |
| `materials/leather/normal.jpg` | Brown Leather | `brown_leather/1k/brown_leather_nor_gl_1k.jpg` |
| `materials/leather/arm.jpg` | Brown Leather | `brown_leather/1k/brown_leather_arm_1k.jpg` |
| `materials/metal/normal.jpg` | Metal Plate | `metal_plate/1k/metal_plate_nor_gl_1k.jpg` |
| `materials/metal/arm.jpg` | Metal Plate | `metal_plate/1k/metal_plate_arm_1k.jpg` |
| `materials/concrete/normal.jpg` | Worn Concrete Floor 02 | `concrete_floor_worn_02/1k/concrete_floor_worn_02_nor_gl_1k.jpg` |

Notes for future asset work:

- `arm` maps are glTF-style **AO/Roughness/Metalness** packed into R/G/B, which is
  exactly what three.js reads for `roughnessMap` (green) and `metalnessMap`
  (blue). The red AO channel is unused on characters because AO baked for a flat
  plane darkens curved limbs incorrectly.
- `nor_gl` is the OpenGL-convention normal map three.js expects (not `nor_dx`).
- HDRs are 32-bit RADIANCE (`RGBELoader`), 1024×512.
- Only 1k maps are committed. If a larger screen budget ever allows 2k, swap the
  files in place — the loader paths do not change.
