# Ground edges

Where two kinds of ground meet, the stronger one spills over the weaker one with a ragged edge.
Each `<ground>_edges.png` here is the shape of that spill. Repaint any of them in Paint.NET and build again.

**Which ground is on top** is the `ORDER` list in `src/world/terrain.js` (later in the list = on top).

## Layout (see `_TEMPLATE.png`)
The sheet is 192 x 80 px: 12 columns of 16 px tiles, and 5 rows. The rows are five versions of the same piece,
picked at random so the edge does not repeat. A piece is drawn on the weaker tile.

| Columns | Template colour | Meaning |
|---|---|---|
| 1-4 | red | the stronger ground lies to the north, east, south, west |
| 5-8 | green | it only touches the corner: north-east, south-east, south-west, north-west |
| 9-12 | blue | it lies on both sides of the corner (same corner order); added on top of two red pieces |

Keep every red edge 4 px deep at its two ends, and every green corner 4 px wide where it leaves the tile,
so neighbouring tiles join without a step.

## Colours
- **Solid grey** shows the ground's own tile, so one sheet works for every region's version of it.
  Grey 200 is the tile as it is, darker grey darkens it, lighter grey (up to white) brightens it.
- **Solid colour** (anything not grey) is drawn exactly as painted: flowers, embers, frost.
- **Half see-through** pixels are the shadow on the weaker ground. They are left out where the same ground
  continues into another region.
- **Fully transparent** leaves the weaker ground alone.
