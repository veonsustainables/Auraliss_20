/** A name for something inside a drawing that is used more than once on a page. Each copy points at its own part: a browser cannot use one that is not shown. */
let n = 0;
export const uid = (what: string) => `${what}-${n++}`;
