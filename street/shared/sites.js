// Where each shop stands in Ire City, along the avenue. Shops think in the metres of the old lane (their own floor, front line at z = 7.3); a site says where that is in the town.
// Town places are measured from the car house. sx: the middle of the front, cx: the same place in the shop's own metres, hw: half its width.
export const FRONTLINE = -82, LINE = 7.3, DOWN = FRONTLINE - LINE;
const site = (k, shop, sx, cx, hw, name, wait) => ({ k, shop, sx, cx, hw, name, wait, dx: sx - cx, dz: DOWN });
export const SITES = {
  men: site('men', 'boutique', -430, 19.1, 5.45, 'Tamarind Gents', 'the men\u2019s boutique'),
  women: site('women', 'boutique', -262, 0, 6.25, 'Tamarind Row', 'the boutique'),
  junior: site('junior', 'boutique', 100, 9.95, 3.78, 'Little Tamarind', 'the children\u2019s shop'),
  toys: site('toys', 'toys', 270, -14, 5.15, 'Kite & Drum', 'the toy shop'),
  beauty: site('beauty', 'beauty', 760, 30.74, 5.95, 'Beauty House', 'the beauty house'),
};
export const SHOPS = ['boutique', 'toys', 'beauty'];
