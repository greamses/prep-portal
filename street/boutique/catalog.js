// Everything the shop sells. Edit names, prices, colours and text here.
// who: 'women' or 'men'; leave it out for things anyone can wear.
// cut: which pattern in garments.js draws it. f: fabric (see FABRICS in garments.js).
import { KITITEMS } from './kit.js';
export const SHOP = { name: 'Tamarind Row', currency: '$', delivery: 12, freeOver: 250 };

export const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
// Body measurements in cm that each size is cut for.
export const CHART = { chest: [82, 87, 92, 99, 107], waist: [64, 69, 74, 81, 89], hip: [90, 95, 100, 107, 115] };
// children's sizes go by age
export const SIZES_K = ['6-7', '8-9', '10-11'], CHART_K = { chest: [64, 70, 76], waist: [54, 58, 62], hip: [68, 75, 79] };
export const SHOE_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];

export const SLOTS = { top: 'Tops', outer: 'Coats and jackets', bottom: 'Trousers and skirts', dress: 'Dresses', shoes: 'Shoes', socks: 'Socks', bag: 'Bags', hat: 'Hats and caps', glasses: 'Glasses', neck: 'Necklaces', ears: 'Earrings', belt: 'Belts', wrist: 'Watches', under: 'Underwear' };
// the website sets data-grown="no" on the page until it knows that the visitor is an adult: then the underwear is not in the shop at all
export const GROWN = typeof document === 'undefined' || document.documentElement.dataset.grown !== 'no';
export const partOf = it => it.on || it.slot; // where on the body it goes
export const isSmall = slot => !['top', 'outer', 'bottom', 'dress'].includes(slot); // no hanger: it stands on a shelf

export const ITEMS = [
  { id: 'tee', slot: 'top', cut: 'tee', f: 'plain', name: 'Crew tee', price: 38, about: 'Heavy organic cotton, cut straight with a close neck rib.',
    cols: [['White', '#f4f1ec'], ['Ink', '#22242c'], ['Tomato', '#c93a26']] },
  { id: 'breton', slot: 'top', cut: 'longtee', f: 'stripe', name: 'Breton top', price: 58, about: 'Long-sleeved cotton jersey with a wide, boat-like neck.',
    cols: [['Navy stripe', '#f3efe6', '#22315e'], ['Red stripe', '#f3efe6', '#b32a24'], ['Black stripe', '#f3efe6', '#1c1c1f']] },
  { id: 'shirt', who: 'men', slot: 'top', cut: 'shirt', f: 'plain', name: 'Poplin shirt', price: 84, about: 'Crisp cotton poplin with a proper collar and a loose body.',
    cols: [['Sky', '#a9c6e6'], ['White', '#f6f6f4'], ['Rose', '#e5a3ab']] },
  { id: 'cami', who: 'women', slot: 'top', cut: 'cami', f: 'satin', name: 'Silk camisole', price: 76, about: 'Washed silk on fine straps. Sits well under a blazer.',
    cols: [['Champagne', '#e2c39b'], ['Wine', '#6d1631'], ['Black', '#1d1c20']] },
  { id: 'roll', who: 'men', slot: 'top', cut: 'rollneck', f: 'rib', name: 'Ribbed roll neck', price: 118, about: 'Merino rib, close to the body, long in the sleeve.',
    cols: [['Mustard', '#cf9427'], ['Oat', '#d9cbb4'], ['Black', '#232226']] },

  { id: 'blouse', who: 'women', slot: 'top', cut: 'longtee', f: 'satin', name: 'Satin blouse', price: 96, about: 'Heavy satin with long sleeves and a wide neck.',
    cols: [['Pearl', '#eee2cf'], ['Emerald', '#0f6b52'], ['Plum', '#5a2148']] },
  { id: 'knit', who: 'women', slot: 'top', cut: 'rollneck', f: 'rib', name: 'Fine roll neck', price: 104, about: 'Soft fine rib that follows the body.',
    cols: [['Blush', '#dfb3a6'], ['Ivory', '#eee6d6'], ['Berry', '#7c1f3d']] },

  { id: 'blazer', slot: 'outer', cut: 'blazer', f: 'twill', name: 'One-button blazer', price: 240, about: 'Wool twill with a soft shoulder and flap pockets.',
    cols: [['Black', '#26252b'], ['Cobalt', '#2445a8'], ['Fuchsia', '#c22a6b']] },
  { id: 'check', who: 'men', slot: 'outer', cut: 'longcoat', f: 'check', name: 'Checked wool coat', price: 390, about: 'Double-faced wool to the knee, worn open.',
    cols: [['Camel check', '#b98a55', '#5b3a22'], ['Grey check', '#8f9096', '#3a3b42'], ['Plum check', '#7d3a56', '#2f1524']] },
  { id: 'trench', slot: 'outer', cut: 'trench', f: 'twill', name: 'Belted trench', price: 320, about: 'Cotton gabardine, tied at the waist, with a storm collar.',
    cols: [['Stone', '#c9b48e'], ['Navy', '#28304a'], ['Brick', '#a14a30']] },
  { id: 'coat', who: 'women', slot: 'outer', cut: 'longcoat', f: 'twill', name: 'Long wool coat', price: 380, about: 'Clean lines to the knee, worn open.',
    cols: [['Camel', '#c08f58'], ['Cream', '#e9dfcb'], ['Forest', '#24463a']] },
  { id: 'denimj', slot: 'outer', cut: 'trucker', f: 'denim', name: 'Denim jacket', price: 145, about: 'Rigid 13 oz denim, boxy, with two chest pockets.',
    cols: [['Mid blue', '#4d74a3'], ['Indigo', '#26375e'], ['Ecru', '#e4dac6']] },

  { id: 'jean', slot: 'bottom', cut: 'jean', f: 'denim', name: 'Straight jean', price: 110, about: 'High rise and a straight leg that skims the ankle.',
    cols: [['Indigo', '#2b3d66'], ['Light wash', '#86a5c8'], ['Black', '#26262b']] },
  { id: 'wide', slot: 'bottom', cut: 'wide', f: 'plain', name: 'Wide-leg trouser', price: 130, about: 'Fluid crepe that falls from the hip to the floor.',
    cols: [['Ivory', '#ece4d4'], ['Tomato', '#c93a26'], ['Black', '#222126']] },
  { id: 'tailored', slot: 'bottom', cut: 'tailored', f: 'twill', name: 'Tailored trouser', price: 125, about: 'Tapered wool with a pressed crease. Pairs with the blazer.',
    cols: [['Black', '#26252b'], ['Cobalt', '#2445a8'], ['Fuchsia', '#c22a6b']] },
  { id: 'pleat', who: 'women', slot: 'bottom', cut: 'pleat', f: 'satin', name: 'Pleated midi skirt', price: 115, about: 'Knife pleats in heavy satin that swing as you walk.',
    cols: [['Copper', '#b8673a'], ['Lilac', '#ab94cf'], ['Midnight', '#23294d']] },
  { id: 'mini', who: 'women', slot: 'bottom', cut: 'mini', f: 'leather', name: 'Leather mini', price: 160, about: 'Soft lambskin in a short A-line.',
    cols: [['Black', '#1f1d20'], ['Oxblood', '#5f1722'], ['Tan', '#a9683a']] },

  { id: 'minijean', who: 'women', slot: 'bottom', cut: 'mini', f: 'denim', name: 'Denim mini skirt', price: 72, about: 'Rigid denim in a short A-line, with a real button.',
    cols: [['Mid blue', '#4d74a3'], ['Ecru', '#e4dac6'], ['Black', '#26262b']] },
  { id: 'miniwax', who: 'women', slot: 'bottom', cut: 'mini', f: 'wax', name: 'Wax print mini', price: 78, about: 'Printed cotton that keeps its shape.',
    cols: [['Marigold', '#e79a1c', '#1c3f8f', '#c22f22'], ['Teal', '#127f86', '#f2b632', '#5d1433'], ['Coral', '#e2583e', '#fae3b4', '#1d2550']] },
  { id: 'bumshort', who: 'women', slot: 'bottom', cut: 'bumshort', f: 'denim', name: 'Denim bum shorts', price: 58, about: 'High waist, short leg, four pockets.',
    cols: [['Light wash', '#86a5c8'], ['Indigo', '#2b3d66'], ['White', '#efece4']] },
  { id: 'trunks', who: 'men', slot: 'bottom', cut: 'trunks', f: 'floral', name: 'Swim shorts', price: 48, about: 'Quick to dry, with a drawcord.',
    cols: [['Navy floral', '#202a55', '#f3d3dc', '#7fa6d8'], ['Coral', '#e2583e', '#fae3b4', '#1d2550'], ['Teal', '#127f86', '#f2b632', '#eef6f0']] },

  // swimwear hangs with the tops
  { id: 'swimsuit', who: 'women', slot: 'dress', cut: 'swimsuit', f: 'satin', name: 'One-piece swimsuit', price: 68, about: 'Holds firm, dries fast. The pool in the park is open.',
    cols: [['Navy', '#1d2c5c'], ['Tomato', '#c93a26'], ['Emerald', '#0f6b52']] },
  { id: 'bikini', who: 'women', slot: 'dress', cut: 'bikini', f: 'stripe', name: 'High-waist bikini', price: 62, about: 'A sporty top and a high waist that stay put when you dive.',
    cols: [['Navy stripe', '#f3efe6', '#22315e'], ['Red stripe', '#f3efe6', '#b32a24'], ['Green stripe', '#f6f1e2', '#1f7d5a']] },

  { id: 'slip', who: 'women', slot: 'dress', cut: 'slip', f: 'satin', name: 'Bias slip dress', price: 168, about: 'Satin cut on the bias, so it follows the body and moves.',
    cols: [['Rose', '#d98a94'], ['Emerald', '#0f6b52'], ['Black', '#1d1c20']] },
  { id: 'wax', who: 'women', slot: 'dress', cut: 'aline', f: 'wax', name: 'Wax print dress', price: 185, about: 'Bold printed cotton with a fitted waist and a full skirt.',
    cols: [['Marigold', '#e79a1c', '#1c3f8f', '#c22f22'], ['Teal', '#127f86', '#f2b632', '#5d1433'], ['Coral', '#e2583e', '#fae3b4', '#1d2550']] },
  { id: 'wrap', who: 'women', slot: 'dress', cut: 'wrap', f: 'floral', name: 'Floral wrap dress', price: 175, about: 'Light viscose crepe with short sleeves and a waist tie.',
    cols: [['Red floral', '#a81f2b', '#f7d9cf', '#f0b23c'], ['Navy floral', '#202a55', '#f3d3dc', '#7fa6d8'], ['Cream floral', '#f1e6d0', '#c2473f', '#4c6b9e']] },
  { id: 'gown', who: 'women', slot: 'dress', cut: 'gown', f: 'satin', name: 'Evening gown', price: 420, about: 'Strapless duchess satin with a boned bodice and a full floor-length skirt.',
    cols: [['Garnet', '#8d1128'], ['Midnight', '#1b2352'], ['Gold', '#c89a45']] },

  // the children's rail: cut to children's own measurements (see CHART_K)
  { id: 'ktee', who: 'kids', slot: 'top', cut: 'tee', f: 'plain', name: 'Play tee', price: 18, about: 'Soft jersey that survives the playground.',
    cols: [['Sunshine', '#f2b92f'], ['Sky', '#5aa9dc'], ['Coral', '#ee6a58']] },
  { id: 'kstripe', who: 'kids', slot: 'top', cut: 'longtee', f: 'stripe', name: 'Stripy top', price: 22, about: 'Long sleeves for cool mornings.',
    cols: [['Green stripe', '#f6f1e2', '#2f9d6b'], ['Pink stripe', '#fbf0ee', '#e0578c'], ['Blue stripe', '#f3efe6', '#2f6fc0']] },
  { id: 'kdenim', who: 'kids', slot: 'outer', cut: 'trucker', f: 'denim', name: 'Little denim jacket', price: 46, about: 'Like the grown-up one, only softer.',
    cols: [['Mid blue', '#5b84b4'], ['Rose', '#d98a94']] },
  { id: 'kjean', who: 'kids', slot: 'bottom', cut: 'jean', f: 'denim', name: 'Comfy jean', price: 32, about: 'Stretch denim with room to climb.',
    cols: [['Blue', '#3f639a'], ['Light wash', '#8fb0d2'], ['Mustard', '#c8912e']] },
  { id: 'kskirt', who: 'kids', slot: 'bottom', cut: 'pleat', f: 'plain', name: 'Twirly skirt', price: 28, about: 'Pleats that fly out when you spin.',
    cols: [['Berry', '#b3346a'], ['Teal', '#1f9490']] },
  { id: 'ksun', who: 'kids', slot: 'top', cut: 'longtee', f: 'plain', name: 'Swim top', price: 24, about: 'Long sleeves that keep the sun off in the water.',
    cols: [['Aqua', '#2fa8b8'], ['Orange', '#f08a35']] },
  { id: 'kswim', who: 'kids', slot: 'bottom', cut: 'trunks', f: 'stripe', name: 'Swim shorts', price: 20, about: 'Made for splashing.',
    cols: [['Blue stripe', '#f3efe6', '#2f6fc0'], ['Coral stripe', '#fbf0ee', '#e2583e']] },
  { id: 'kdress', who: 'kids', slot: 'dress', cut: 'aline', f: 'wax', name: 'Party wax dress', price: 48, about: 'Bright printed cotton with a full skirt.',
    cols: [['Marigold', '#f0a724', '#2657b5', '#d6402c'], ['Pink', '#e2588f', '#fbe39a', '#3a7fc0']] },

  { id: 'sneak', slot: 'shoes', cut: 'sneaker', f: 'leather', name: 'Court sneaker', price: 95, about: 'Smooth leather on a cupped rubber sole.',
    cols: [['White', '#f3f2ee'], ['Black', '#27262b'], ['Tomato', '#c93a26']] },
  { id: 'loafer', who: 'men', slot: 'shoes', cut: 'loafer', f: 'leather', name: 'Penny loafer', price: 150, about: 'Polished calf with a hand-sewn apron.',
    cols: [['Oxblood', '#5b1620'], ['Black', '#1e1c1f'], ['Tan', '#a7683a']] },
  { id: 'pump', who: 'women', slot: 'shoes', cut: 'pump', f: 'leather', name: 'Block-heel pump', price: 165, about: 'A 7 cm heel that you can stand in all evening.',
    cols: [['Red', '#b51f27'], ['Black', '#1c1b1e'], ['Nude', '#d3a78c']] },
  { id: 'stiletto', who: 'women', slot: 'shoes', cut: 'stiletto', f: 'gloss', name: 'Stiletto', price: 240, about: 'A pointed toe, a low-cut side and a 10 cm heel as thin as a pencil.',
    cols: [['Red', '#b0101f'], ['Black', '#151417'], ['Champagne', '#d8b98d']] },
  { id: 'strappy', who: 'women', slot: 'shoes', cut: 'strappy', f: 'gloss', name: 'Evening stiletto', price: 260, about: 'Fine straps, a jewelled clasp at the ankle and a 10 cm heel.',
    cols: [['Gold', '#c9973f'], ['Silver', '#bfc3c9'], ['Midnight', '#1d2450']] },
  { id: 'boot', slot: 'shoes', cut: 'boot', f: 'leather', name: 'Ankle boot', price: 190, about: 'Sleek leather with a 4 cm stacked heel.',
    cols: [['Black', '#1f1d20'], ['Cognac', '#8e4a22'], ['Bone', '#ddd3c2']] },

  { id: 'hightop', slot: 'shoes', cut: 'hightop', f: 'plain', name: 'High-top', price: 88, about: 'Canvas to the ankle on a white rubber sole.',
    cols: [['Black', '#232228'], ['Red', '#b8262a'], ['Ecru', '#e6dcc8']] },
  { id: 'sandal', who: 'women', slot: 'shoes', cut: 'sandal', f: 'leather', name: 'Heeled sandal', price: 120, about: 'Two soft straps, one at the ankle, and a 5 cm heel.',
    cols: [['Tan', '#a7683a'], ['Black', '#1c1b1e'], ['Emerald', '#0f6b52']] },

  { id: 'tote', slot: 'bag', cut: 'tote', f: 'leather', name: 'Market tote', price: 130, about: 'Unlined leather, big enough for a laptop and a loaf.',
    cols: [['Tan', '#ab6a38'], ['Black', '#222024'], ['Cobalt', '#2445a8']] },
  { id: 'cross', who: 'women', slot: 'bag', cut: 'cross', f: 'leather', name: 'Crossbody bag', price: 175, about: 'A small flap bag with a brass clasp and a long strap.',
    cols: [['Tomato', '#c02f20'], ['Black', '#1f1d21'], ['Lilac', '#ab94cf']] },
  { id: 'backpack', slot: 'bag', cut: 'backpack', f: 'leather', name: 'City backpack', price: 160, about: 'Two buckles, one big pocket, and straps that sit flat.',
    cols: [['Cognac', '#8e4a22'], ['Black', '#222024'], ['Forest', '#2c4a38']] },
  { id: 'sling', slot: 'bag', cut: 'sling', f: 'leather', name: 'Bucket bag', price: 145, about: 'A drawstring bucket on a long strap.',
    cols: [['Mustard', '#c08a2c'], ['Wine', '#651a33'], ['Navy', '#28304a']] },
  { id: 'brim', slot: 'hat', cut: 'brim', f: 'felt', name: 'Wide-brim hat', price: 78, about: 'Wool felt with a pinched crown and a grosgrain band.',
    cols: [['Black', '#232125'], ['Camel', '#b98a55'], ['Wine', '#651a33']] },
  { id: 'beret', slot: 'hat', cut: 'beret', f: 'felt', name: 'Wool beret', price: 45, about: 'Boiled wool. Tilt it whichever way you like.',
    cols: [['Red', '#b8262a'], ['Black', '#232125'], ['Oat', '#d6c7ad']] },
  { id: 'cap', slot: 'hat', cut: 'cap', f: 'twill', name: 'Baseball cap', price: 34, about: 'Six panels of brushed cotton and a curved peak.',
    cols: [['Navy', '#28304a'], ['Red', '#b8262a'], ['Stone', '#c9b48e']] },
  { id: 'bucket', slot: 'hat', cut: 'bucket', f: 'denim', name: 'Bucket hat', price: 42, about: 'Soft denim with a stitched brim.',
    cols: [['Mid blue', '#4d74a3'], ['Olive', '#5e6440'], ['Ecru', '#e4dac6']] },
  { id: 'beanie', slot: 'hat', cut: 'beanie', f: 'plain', name: 'Ribbed beanie', price: 30, about: 'Lambswool rib with a deep turn-up.',
    cols: [['Mustard', '#cf9427'], ['Black', '#232226'], ['Teal', '#127f86']] },

  { id: 'aviator', slot: 'glasses', cut: 'aviator', f: 'leather', name: 'Aviator sunglasses', price: 135, about: 'A fine metal frame with a double bridge.',
    cols: [['Gold, green lens', '#gold', '#24382c'], ['Silver, grey lens', '#silver', '#23262c'], ['Rose, brown lens', '#rose', '#5a3324']] },
  { id: 'specs', slot: 'glasses', cut: 'round', f: 'leather', name: 'Round glasses', price: 110, about: 'Light round frames with clear lenses.',
    cols: [['Gold', '#gold', '#dfe8ea'], ['Black', '#1c1b1e', '#dfe8ea'], ['Silver', '#silver', '#dfe8ea']] },
  { id: 'square', slot: 'glasses', cut: 'square', f: 'leather', name: 'Square sunglasses', price: 98, about: 'Thick acetate, squared off at the corners.',
    cols: [['Black', '#17161a', '#1a1c20'], ['Tortoise', '#6b3c1e', '#3a2418'], ['Clear', '#cfd6d6', '#39424c']] },
  { id: 'cateye', who: 'women', slot: 'glasses', cut: 'cateye', f: 'leather', name: 'Cat-eye sunglasses', price: 105, about: 'Swept up at the corners.',
    cols: [['Black', '#17161a', '#1a1c20'], ['Red', '#a81f2b', '#2a1c20'], ['Ivory', '#ece4d4', '#3a2a22']] },

  // hair bands sit on the hair and leave it as it is
  { id: 'band', who: 'women', slot: 'hat', cut: 'band', f: 'velvet', name: 'Velvet hairband', price: 36, about: 'Padded velvet with a knot on top.',
    cols: [['Wine', '#6d1631'], ['Black', '#1b1a1e'], ['Emerald', '#0f6b52']] },
  { id: 'bow', who: 'women', slot: 'hat', cut: 'bow', f: 'satin', name: 'Bow hairband', price: 42, about: 'A slim band with a satin bow to one side.',
    cols: [['Blush', '#e3a7a4'], ['Ivory', '#f0e8d8'], ['Red', '#b51f27']] },
  { id: 'tiara', who: 'women', slot: 'hat', cut: 'tiara', f: 'leather', name: 'Jewelled hairband', price: 95, about: 'Pearls and cut stones on a fine metal band.',
    cols: [['Gold, pearls', '#gold', '#f0e8da'], ['Silver, crystal', '#silver', '#cfe6f2'], ['Rose, ruby', '#rose', '#a3142c']] },

  // no two pieces of jewellery share a design. look: the pendant or ornament of that colour
  { id: 'chain', who: 'women', slot: 'neck', cut: 'chain', f: 'leather', name: 'Pendant necklace', price: 88, about: 'A fine chain that falls to a hanging stone.', look: ['drop', 'moon', 'flower'],
    cols: [['Gold, garnet drop', '#gold', '#a00f2b'], ['Silver, moon and star', '#silver', '#cfe6f2'], ['Rose, emerald flower', '#rose', '#0f7a5a']] },
  { id: 'locket', who: 'women', slot: 'neck', cut: 'locket', f: 'leather', name: 'Charm necklace', price: 96, about: 'A short chain with a solid charm.', look: ['heart', 'butterfly', 'sunburst'],
    cols: [['Gold heart', '#gold', '#b3122e'], ['Silver butterfly', '#silver', '#2a56b8'], ['Gold sunburst', '#gold', '#f0b23c']] },
  { id: 'pearls', who: 'women', slot: 'neck', cut: 'pearls', f: 'leather', name: 'Pearl necklace', price: 160, about: 'Round pearls on silk, with an ornament of its own.', look: ['cameo', 'double', 'cluster'],
    cols: [['Ivory, sapphire cameo', '#f0e8da', '#1f3f9a'], ['Blush, two strands', '#e8c6b8', '#a00f2b'], ['Slate, crystal cluster', '#666c80', '#dcebf3']] },
  { id: 'lariat', who: 'women', slot: 'neck', cut: 'lariat', f: 'leather', name: 'Lariat necklace', price: 124, about: 'A long line down the front that ends in a drop.', look: ['bar', 'leaves', 'tassel'],
    cols: [['Gold, amber bar', '#gold', '#c46a12'], ['Rose leaves', '#rose', '#0f7a5a'], ['Silver tassel', '#silver', '#cfe6f2']] },
  { id: 'collar', who: 'women', slot: 'neck', cut: 'collar', f: 'leather', name: 'Statement necklace', price: 210, about: 'Stones all the way round, for an evening out.', look: ['fan', 'beads', 'coins'],
    cols: [['Gold, ruby fan', '#gold', '#a00f2b'], ['Coral and turquoise beads', '#d9523a', '#15918c'], ['Gold coins', '#gold', '#0f7a5a']] },
  { id: 'hoops', who: 'women', slot: 'ears', cut: 'hoops', f: 'leather', name: 'Hoop earrings', price: 48, about: 'Hollow hoops that weigh almost nothing.', look: ['plain', 'twist', 'beaded'],
    cols: [['Gold', '#gold', '#a00f2b'], ['Silver twist', '#silver', '#cfe6f2'], ['Rose, pearls inside', '#rose', '#f0e8da']] },
  { id: 'drops', who: 'women', slot: 'ears', cut: 'drops', f: 'leather', name: 'Drop earrings', price: 78, about: 'A stone that swings as you turn your head.', look: ['drop', 'pearl', 'leaf'],
    cols: [['Gold, emerald', '#gold', '#0f7a5a'], ['Gold, pearl', '#gold', '#f0e8da'], ['Silver leaf, sapphire', '#silver', '#1f3f9a']] },
  { id: 'chandelier', who: 'women', slot: 'ears', cut: 'chandelier', f: 'leather', name: 'Chandelier earrings', price: 132, about: 'Tiers of little stones that catch the light.', look: ['fan', 'tassel', 'tiers'],
    cols: [['Gold, ruby', '#gold', '#a00f2b'], ['Rose tassel', '#rose', '#d0567c'], ['Silver, crystal', '#silver', '#cfe6f2']] },
  { id: 'studs', who: 'women', slot: 'ears', cut: 'studs', f: 'leather', name: 'Stud earrings', price: 38, about: 'Small, for every day.', look: ['pearl', 'star', 'flower'],
    cols: [['Pearl', '#gold', '#f0e8da'], ['Gold star', '#gold', '#f0b23c'], ['Silver flower', '#silver', '#8f6ad0']] },
  { id: 'belt', slot: 'belt', cut: 'belt', f: 'leather', name: 'Leather belt', price: 65, about: 'Bridle leather with a solid buckle. Tucks the shirt in.',
    cols: [['Black', '#1f1d20'], ['Tan', '#a7683a'], ['Oxblood', '#5b1620']] },
  { id: 'watch', slot: 'wrist', cut: 'watch', f: 'leather', name: 'Slim watch', price: 180, about: 'A thin case on a leather strap.',
    cols: [['Tan and gold', '#a7683a', '#f2ede2', 'gold'], ['Black and silver', '#1f1d20', '#14161c', 'silver'], ['Navy and gold', '#28304a', '#20305c', 'gold']] },

  // underwear stands in its box on the shelf; on: which clothes it takes the place of while you try it on
  { id: 'bras', who: 'women', slot: 'under', on: 'top', cut: 'bra', f: 'plain', name: 'Soft bra', price: 36, about: 'Wire-free, in brushed cotton. One in the box.',
    cols: [['Sand', '#d9b795'], ['Black', '#26242a'], ['Berry', '#8c2c52']] },
  { id: 'panties', who: 'women', slot: 'under', on: 'bottom', cut: 'panties', f: 'plain', name: 'Cotton panties', price: 24, about: 'Three full-cut pairs in soft cotton.',
    cols: [['Pastels', '#e9b8b5', '#cfe0d2', '#f0e2c4'], ['Plain', '#f2eee6', '#d9b795', '#26242a'], ['Brights', '#c93a26', '#2445a8', '#e0a52a']] },
  { id: 'gstring', who: 'women', slot: 'under', on: 'bottom', form: 1, cut: 'gstring', f: 'plain', name: 'G-string', price: 22, about: 'A light triangle on a soft cord. Shown on the mannequin.',
    cols: [['Black', '#26242a'], ['Berry', '#8c2c52'], ['Ivory', '#f2eee6']] },
  { id: 'boxers', who: 'men', slot: 'under', on: 'bottom', cut: 'boxers', f: 'plain', name: 'Boxer shorts', price: 28, about: 'Three pairs with a soft waistband.',
    cols: [['Blues', '#22315e', '#7fa6d8', '#dfe6ee'], ['Greys', '#26262b', '#8f9096', '#dcdad6'], ['Brights', '#0f6b52', '#c93a26', '#e0a52a']] },
  // what hangs at home for the night
  { id: 'pjw', home: 1, who: 'women', slot: 'top', cut: 'longtee', f: 'satin', name: 'Pyjama top', price: 62, about: 'Cool satin, loose and long in the sleeve.', cols: [['Dusk', '#8f9fce'], ['Rose', '#d9a0a8']] },
  { id: 'pjwb', home: 1, who: 'women', slot: 'bottom', cut: 'wide', f: 'satin', name: 'Pyjama trousers', price: 58, about: 'Cool satin with a soft waist.', cols: [['Dusk', '#8f9fce'], ['Rose', '#d9a0a8']] },
  { id: 'pjm', home: 1, who: 'men', slot: 'top', cut: 'shirt', f: 'stripe', name: 'Pyjama shirt', price: 62, about: 'Brushed cotton with a collar.', cols: [['Navy stripe', '#dfe6ee', '#3a5486'], ['Green stripe', '#eef2e6', '#4a7a5c']] },
  { id: 'pjmb', home: 1, who: 'men', slot: 'bottom', cut: 'wide', f: 'stripe', name: 'Pyjama trousers', price: 58, about: 'Brushed cotton, wide in the leg.', cols: [['Navy stripe', '#dfe6ee', '#3a5486'], ['Green stripe', '#eef2e6', '#4a7a5c']] },
  { id: 'pjk', home: 1, who: 'kids', slot: 'top', cut: 'longtee', f: 'stripe', name: 'Star pyjama top', price: 20, about: 'Soft, warm and ready for stories.', cols: [['Blue stripe', '#eef2fb', '#5a79c4'], ['Red stripe', '#fbf0ee', '#d05a5a']] },
  { id: 'pjkb', home: 1, who: 'kids', slot: 'bottom', cut: 'jean', f: 'plain', name: 'Star pyjama trousers', price: 20, about: 'Soft, warm and ready for stories.', cols: [['Blue', '#5a79c4'], ['Red', '#d05a5a']] },
  // national kits, sold at the football academy (kit.js)
  ...KITITEMS,
];
export const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));

// [item, colour index] sets worn by the mannequins around the shop.
export const LOOKS = {
  windowL: { name: 'Fuchsia suit', body: 'mid', skin: 3, wear: [['cami', 0], ['blazer', 2], ['tailored', 2], ['stiletto', 1], ['chain', 0], ['drops', 0]] },
  windowR: { name: 'Marigold day', body: 'curvy', skin: 4, wear: [['wax', 0], ['pump', 0], ['cross', 1], ['cateye', 1], ['hoops', 0], ['bow', 1]] },
  centreA: { name: 'Gallery evening', body: 'mid', skin: 1, wear: [['gown', 0], ['strappy', 0], ['collar', 0], ['chandelier', 0]] },
  centreB: { name: 'Sunday coat', body: 'broad', skin: 4, wear: [['roll', 2], ['check', 0], ['jean', 0], ['boot', 1], ['specs', 1]] },
  centreD: { name: 'Dinner out', body: 'slim', skin: 4, wear: [['blouse', 1], ['pleat', 2], ['stiletto', 2], ['lariat', 0], ['drops', 0], ['band', 2]] },
  centreC: { name: 'Left Bank', body: 'slim', skin: 2, wear: [['breton', 0], ['pleat', 0], ['sneak', 0], ['beret', 0]] },
  her: { name: 'Dressing room, women', body: 'mid', skin: 0, wear: [['slip', 1]] },
  her2: { name: 'Dressing room, evening', body: 'curvy', skin: 3, wear: [['wrap', 1], ['pearls', 0]] },
  menA: { name: 'City suit', body: 'broad', skin: 4, wear: [['shirt', 1], ['blazer', 1], ['tailored', 1], ['loafer', 1], ['watch', 1]] },
  menC: { name: 'Weekend', body: 'broad', skin: 2, wear: [['tee', 0], ['denimj', 1], ['jean', 2], ['sneak', 0], ['cap', 0]] },
  him: { name: 'Dressing room, men', body: 'broad', skin: 3, wear: [['shirt', 1], ['jean', 0]] },
  kidA: { name: 'Playground', body: 'boy', skin: 3, wear: [['ktee', 1], ['kjean', 2], ['hightop', 1], ['cap', 1]] },
  kidB: { name: 'Birthday', body: 'girl', skin: 4, wear: [['kdress', 0], ['sneak', 0]] },
  start: { name: 'Your look', body: 'mid', skin: 0, wear: [['shirt', 0], ['wide', 1], ['loafer', 0], ['tote', 0]] },
};

export const BODIES = {
  slim: { label: 'Slim', build: 'slim', height: 173, chest: 90, waist: 60, hip: 96, bust: 1 },
  mid: { label: 'Mid', build: 'mid', height: 172, chest: 92, waist: 63, hip: 107, bust: 1 },
  curvy: { label: 'Curvy', build: 'curvy', height: 170, chest: 94, waist: 65, hip: 112, bust: 1 },
  broad: { label: 'Broad', build: 'broad', height: 185, chest: 94, waist: 76, hip: 98, bust: 0 },
  girl: { label: 'Girl', build: 'girl', height: 136, chest: 63, waist: 53, hip: 77, bust: 0, kid: true },
  boy: { label: 'Boy', build: 'boy', height: 142, chest: 75, waist: 61, hip: 73, bust: 0, kid: true },
};
export const SKINS = ['#e2bfab', '#d8b097', '#bf9478', '#93684f', '#5f4236', '#46312a'];
// what the mannequins are lacquered in
export const FINISH = ['#ece6dc', '#d6c9b7', '#b7aa9b', '#8b7d71', '#3b3836', '#211f1f'];
