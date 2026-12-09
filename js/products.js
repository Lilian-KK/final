/* ===== Product catalog =====
   One list of every drink, shared by the homepage, menu and cart.
   id     → used in the cart and for the photo file name
   name   → shown on the page
   price  → in dollars
   image  → photo used on the menu and in the cart */
const CATEGORIES = [
  { id: 'milk-tea', name: 'Milk tea' },
  { id: 'freshly-brewed', name: 'Freshly brewed' },
  { id: 'fruit-drinks', name: 'Fruit drinks' },
  { id: 'specialty', name: 'Specialty' },
];

const PRODUCTS = [
  // Milk tea
  { id: 'brown-sugar-black-milk-tea-with-pearls', category: 'milk-tea', name: 'brown sugar black milk tea with pearls', price: 5.50, image: 'images/menu/brown-sugar-black-milk-tea-with-pearls.png' },
  { id: 'brown-sugar-oolong-milk-tea', category: 'milk-tea', name: 'brown sugar oolong milk tea', price: 4.75, image: 'images/menu/brown-sugar-oolong-milk-tea.png' },
  { id: 'caramel-black-milk-tea', category: 'milk-tea', name: 'caramel black milk tea', price: 5.25, image: 'images/menu/caramel-black-milk-tea.png' },
  { id: 'earl-grey-milk-tea-with-3js', category: 'milk-tea', name: 'earl grey milk tea with 3j’s', price: 6.25, image: 'images/menu/earl-grey-milk-tea-with-3js.png' },
  { id: 'oolong-milk-tea', category: 'milk-tea', name: 'oolong milk tea', price: 4.75, image: 'images/menu/oolong-milk-tea.png' },
  // Freshly brewed
  { id: 'earl-grey-tea', category: 'freshly-brewed', name: 'earl grey tea', price: 5.50, image: 'images/menu/earl-grey-tea.png' },
  { id: 'jasmine-green-tea', category: 'freshly-brewed', name: 'jasmine green tea', price: 4.50, image: 'images/menu/jasmine-green-tea.png' },
  { id: 'oolong-tea', category: 'freshly-brewed', name: 'oolong tea', price: 4.50, image: 'images/menu/oolong-tea.png' },
  { id: 'signature-milk-foam-black-coffee', category: 'freshly-brewed', name: 'signature milk foam black coffee', price: 6.00, image: 'images/menu/signature-milk-foam-black-coffee.png' },
  { id: 'vietnamese-coffee', category: 'freshly-brewed', name: 'vietnamese coffee', price: 5.75, image: 'images/menu/vietnamese-coffee.png' },
  // Fruit drinks
  { id: 'hibiscus-green-tea', category: 'fruit-drinks', name: 'hibiscus green tea', price: 5.25, image: 'images/menu/hibiscus-green-tea.png' },
  { id: 'honey-green-tea', category: 'fruit-drinks', name: 'honey green tea', price: 5.25, image: 'images/menu/honey-green-tea.png' },
  { id: 'lemon-green-tea', category: 'fruit-drinks', name: 'lemon green tea', price: 5.25, image: 'images/menu/lemon-green-tea.png' },
  { id: 'lemon-winter-melon-basil', category: 'fruit-drinks', name: 'lemon winter melon basil', price: 6.75, image: 'images/menu/lemon-winter-melon-basil.png' },
  { id: 'lemon-yogurt-drink', category: 'fruit-drinks', name: 'lemon yogurt drink', price: 6.00, image: 'images/menu/lemon-yogurt-drink.png' },
  { id: 'lychee-oolong-tea', category: 'fruit-drinks', name: 'lychee oolong tea', price: 5.25, image: 'images/menu/lychee-oolong-tea.png' },
  { id: 'mango-yogurt-drink', category: 'fruit-drinks', name: 'mango yogurt drink', price: 6.00, image: 'images/menu/mango-yogurt-drink.png' },
  { id: 'peach-green-tea', category: 'fruit-drinks', name: 'peach green tea', price: 5.25, image: 'images/menu/peach-green-tea.png' },
  { id: 'peach-yogurt-drink', category: 'fruit-drinks', name: 'peach yogurt drink', price: 6.00, image: 'images/menu/peach-yogurt-drink.png' },
  // Specialty
  { id: 'creme-brulee-strawberry-latte', category: 'specialty', name: 'creme brulee strawberry latte', price: 7.75, image: 'images/menu/creme-brulee-strawberry-latte.png' },
  { id: 'lychee-smoothie', category: 'specialty', name: 'lychee smoothie', price: 6.50, image: 'images/menu/lychee-smoothie.png' },
  { id: 'mango-smoothie', category: 'specialty', name: 'mango smoothie', price: 6.50, image: 'images/menu/mango-smoothie.png' },
  { id: 'matcha-smoothie', category: 'specialty', name: 'matcha smoothie', price: 6.50, image: 'images/menu/matcha-smoothie.png' },
  { id: 'matcha-tea-latte', category: 'specialty', name: 'matcha tea latte', price: 5.50, image: 'images/menu/matcha-tea-latte.png' },
  { id: 'milk-foam-peach-slush-with-star-jelly', category: 'specialty', name: 'milk foam peach slush with star jelly', price: 7.50, image: 'images/menu/milk-foam-peach-slush-with-star-jelly.png' },
  { id: 'peach-smoothie', category: 'specialty', name: 'peach smoothie', price: 6.50, image: 'images/menu/peach-smoothie.png' },
  { id: 'strawberry-matcha-latte', category: 'specialty', name: 'strawberry matcha latte', price: 6.50, image: 'images/menu/strawberry-matcha-latte.png' },
  { id: 'taro-smoothie', category: 'specialty', name: 'taro smoothie', price: 6.50, image: 'images/menu/taro-smoothie.png' },
  { id: 'thai-tea-latte', category: 'specialty', name: 'thai tea latte', price: 7.00, image: 'images/menu/thai-tea-latte.png' },
];

const getProduct = id => PRODUCTS.find(p => p.id === id);

/* ===== Drink details (used on drink.html) =====
   description → short blurb under the price
   included    → topping that comes with the drink at no extra charge (optional) */
const DRINK_DETAILS = {
  // Milk tea
  'brown-sugar-black-milk-tea-with-pearls': { description: 'Black milk tea meets rich brown sugar and chewy pearls. A sweet little pick-me-up, made your way.', included: 'Pearls' },
  'brown-sugar-oolong-milk-tea': { description: 'Toasty oolong milk tea swirled with brown sugar syrup and finished with a soft layer of cream.' },
  'caramel-black-milk-tea': { description: 'Bold black tea and creamy milk with a buttery caramel finish. Smooth, cozy and easy to love.' },
  'earl-grey-milk-tea-with-3js': { description: 'Fragrant Earl Grey milk tea loaded with the 3J’s: pearls, pudding and grass jelly.', included: '3J’s' },
  'oolong-milk-tea': { description: 'Roasted oolong shaken with milk for a mellow, nutty sip that’s never too heavy.' },
  // Freshly brewed
  'earl-grey-tea': { description: 'Bright black tea scented with bergamot, brewed fresh throughout the day.' },
  'jasmine-green-tea': { description: 'Delicate green tea with a light floral jasmine aroma. Clean, crisp and refreshing.' },
  'oolong-tea': { description: 'Smooth, toasty oolong brewed fresh. A classic for anyone who loves the taste of real tea.' },
  'signature-milk-foam-black-coffee': { description: 'Strong black coffee topped with our salty-sweet signature milk foam. Sip it through the cream.' },
  'vietnamese-coffee': { description: 'Dark, bold coffee mellowed with sweetened condensed milk. Rich, strong and perfect over ice.' },
  // Fruit drinks
  'hibiscus-green-tea': { description: 'Tart, ruby-red hibiscus brewed with green tea for a bright, fruity refresher.' },
  'honey-green-tea': { description: 'Fresh green tea sweetened with golden honey. Simple, light and soothing.' },
  'lemon-green-tea': { description: 'Green tea with a squeeze of fresh lemon. Zesty, bright and always refreshing.' },
  'lemon-winter-melon-basil': { description: 'Mellow winter melon tea with fresh lemon and basil seeds. Sweet, tangy and a little herbal.' },
  'lemon-yogurt-drink': { description: 'Creamy yogurt shaken with fresh lemon for a tangy, smooth refresher.' },
  'lychee-oolong-tea': { description: 'Floral lychee meets toasty oolong for a fruity tea with a smooth finish.' },
  'mango-yogurt-drink': { description: 'Ripe mango blended into creamy yogurt. Tropical, tangy and smooth.' },
  'peach-green-tea': { description: 'Juicy peach and fresh green tea for a light, sunny sip.' },
  'peach-yogurt-drink': { description: 'Sweet peach shaken with creamy yogurt. Fruity, tangy and refreshing.' },
  // Specialty
  'creme-brulee-strawberry-latte': { description: 'Strawberry milk layered under a torched crème brûlée topping. Dessert in a cup.' },
  'lychee-smoothie': { description: 'Lychee blended with ice into a frosty, floral smoothie.' },
  'mango-smoothie': { description: 'Ripe mango blended into a thick, frosty smoothie. Pure sunshine.' },
  'matcha-smoothie': { description: 'Earthy matcha blended with milk and ice into a creamy green smoothie.' },
  'matcha-tea-latte': { description: 'Stone-ground matcha whisked into creamy milk. Smooth, earthy and lightly sweet.' },
  'milk-foam-peach-slush-with-star-jelly': { description: 'Icy peach slush with star-shaped jelly, topped with our signature milk foam.', included: 'Star jelly' },
  'peach-smoothie': { description: 'Sweet peach blended with ice into a frosty, fruity smoothie.' },
  'strawberry-matcha-latte': { description: 'Strawberry purée layered with creamy milk and a pour of matcha. Fruity meets earthy.' },
  'taro-smoothie': { description: 'Creamy, nutty taro blended into a lavender-purple smoothie.' },
  'thai-tea-latte': { description: 'Spiced Thai tea with creamy milk. Bold, sweet and bright orange.' },
};
