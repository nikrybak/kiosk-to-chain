declare const kopecksBrand: unique symbol;

export type Kopecks = number & { readonly [kopecksBrand]: true };
