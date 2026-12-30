// A value that may be written as text, a number or a date and is read as text. Empty stays empty.
import { z } from "zod";

export const written = z.preprocess((value) => (value === null || value === undefined ? value : String(value)), z.string().nullish());
