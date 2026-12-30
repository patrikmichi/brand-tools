# Template

Make one design in many versions without anyone touching keyframes.

1. **Collect the versions** in a table: file name, each text, colors, pictures, size. Ask for what is missing before you build; never fill in a name or a price.
2. **Build the master** with `motion`, in one composition, with the longest text and the shortest text of the table both tried and looked at.
3. **Keep what changes apart:** one layer per text, one item per picture. Text boxes and backgrounds that follow the text use an expression on `sourceRectAtTime()`.
4. **One version first:** `duplicate_comp`, then `text` and `replace_source` in the duplicate. A precomposition is shared by all duplicates, so changing text only works on layers of the duplicated composition itself. Look at it, and have the person agree when there are more than five versions.
5. **Build the rest** in batches of one `mcp__aftereffects__apply` per version, named as in the table.
6. **Other formats** (9:16, 1:1) are their own layout from the same parts, not a scaled one.
7. **Check every version:** its resting frame, read against the table letter by letter. Then `render` each to its own file.

Output: the table with one file per row, and the versions that differ in anything but the table's values.
