# Media provenance - L02

Per `docs/copyright-and-sourcing.md`: never extract a textbook's own photographs;
source an openly-licensed equivalent and record its source and licence here.

**Neither image file exists yet.** One block carries an `image.src` that points at
a file a later pass has to produce, so the lesson currently has one dangling image
reference. Nothing was downloaded and nothing was generated at this stage.

## solar-radiation-over-india.jpg

- Used by: `blocks/L02/blk-l02-s06.json` (`image.src`), shown from the first beat.
- Stands in for: the source's *Fig. 13.3: Solar Radiation Over India by Anna Mani
  and S. Rangarajan* (p.4 / book p.255) - the printed front cover of the 1982
  monograph, a golden sunset over water with the title in blue type.
  **The textbook's own printed reproduction must not be cropped out of the page
  and used.**
- **This file must be a real photograph, never generated.** The slide's whole
  argument is that a real artefact - a book that exists, with a date and two
  authors on it - is the evidence, and a generated picture of a book cover would
  be a fabricated artefact. There is deliberately **no `.prompt.txt` for it**.

### What a later pass has to establish first

The monograph's cover is itself a copyrighted design, so a scan or screenshot of
the cover is a reproduction of copyrighted material. Before downloading anything,
work down this list and take the first option that actually works:

1. An openly-licensed photograph of the **physical book** (spine or cover, in a
   library or on a shelf) that credits the title, `Anna Mani`, `S. Rangarajan`
   and `1982` legibly enough to read beside the slide's claim. Check the licence
   on the file's own Commons page, not from the file name.
2. Failing that, a photograph of a **solar-radiation measuring instrument in the
   field** (a pyranometer or a solar radiation station) from Wikimedia Commons or
   another openly-licensed source. This is the recommended fallback: it carries
   the same claim - *a person measured first, the panels came later* - and the
   slide's prose names no cover detail, so the block's `image.alt` and
   `image.caption` must be **rewritten** to describe the new picture if the
   fallback is used.
3. Failing both, drop the image: make `blk-l02-s06.json` a prose-only block and
   record the reason in `GENERATION-LOG.md`. A missing picture on this slide is
   better than an invented or unlicensed one.

Whatever is used, it must be **opened and looked at** before it is committed, and
its licence read from the file's own page (`prop=imageinfo&iiprop=extmetadata`).

### Licence record

(to be completed when the file is produced)

| file | source | author | licence | added |
|---|---|---|---|---|
| solar-radiation-over-india.jpg | - | - | - | - |