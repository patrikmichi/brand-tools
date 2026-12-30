// Words that lean on the next one: they never end a line and are never the large word.
const leaning = new Set("a an the of to in on at by for with from and or but is are as i v vo s so z zo k ku o u na do od po pri pre za bez nad pod ale aj či je sú sa".split(" "));

export const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export const weak = (word: string) => leaning.has(bare(word));
