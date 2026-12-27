# Coat data

Load `js/cat-maker.js` before core. Call `const C = coatSpec(key, game = S)` with a built-in key, a made cat ID, or an immutable draft (also used for Album snapshots). Replace a draft on edit. The returned plain object is shared and read-only. `catShape(key)` gives the existing proportions and separate paint cache. Made cats use Bean's shape.

`coatRegion(C, part)` returns `{color, markings}`. All colours are six-digit hex. Draw in local, unmirrored coordinates. Mirror asymmetric head and body masks back when the pose flips.

| part | Fill and marks in paint order |
| --- | --- |
| head | base, then stripes, patches, mask, blaze or muzzle, chin, freckle |
| ear | ear or base, inner ear uses earIn or #FFA2B2 |
| body | base, then flank marks and bib |
| belly | belly |
| front, rear | paw fill for each pair, legs start in base |
| tail | tail or base, then stripes |
| tailTip | tailTip, paint a separate end only if tip is set |

`C.markings` is an ordered list of `{region, kind, color}`. Kinds are `stripes patch sparkle calico patches tortie cow mask blaze muzzle bib chin freckle`. Calico, patches and tortie have two entries per region in left then right head order. Use the same two colours on the haunches. See `makerMask`, `makerHaunch` and the original masks in `js/art.js`.

`C.base` aliases fur. `dark` is the outline, `face` the facial ink. `eyes` is [left, right] as seen head-on. A missing `eye` means solid ink. `nose` is the nose fill. `rim` and `mouthRim` request a light under-stroke on eyes and muzzle. Cheeks show unless `cheeks === false`. `socks` is Plain, Socks (all four) or Mittens (front). Original keys retain their exact art fields, including `mark`, `stripe`, `lid` and `sprout`.

Save only `cleanCoat(draft)` in `ownCats[id]`. It whitelists name, fur, pattern, second, eyes, nose, paws, tip, chin, chest, freckle and cheeks. IDs are never puzzle colours. Deleted IDs go in `catGone`. Undo creates a fresh ID.
