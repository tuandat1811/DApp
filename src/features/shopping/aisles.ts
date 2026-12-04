import { foldText } from '@/lib/text';

/** Store sections, in the order the list shows them. */
export const AISLES = ['produce', 'meat', 'chilled', 'dry', 'seasoning', 'drinks', 'other'] as const;
export type Aisle = (typeof AISLES)[number];

/**
 * Words that put an item in a section, in Vietnamese and English (names can be typed in
 * either). Longer phrases win over shorter ones: "nước mắm" is a sauce though "nước" is a drink,
 * "cà chua" is a vegetable though "cá" is fish.
 */
const WORDS: Record<Exclude<Aisle, 'other'>, string[]> = {
  produce: [
    'rau', 'rau thơm', 'rau muống', 'rau cải', 'cải', 'bắp cải', 'cải thảo', 'súp lơ', 'bông cải',
    'xà lách', 'hành', 'hành tây', 'hành lá', 'hành tím', 'tỏi', 'gừng', 'nghệ', 'ớt', 'ớt chuông',
    'cà chua', 'cà rốt', 'cà tím', 'khoai', 'khoai tây', 'khoai lang', 'củ cải', 'nấm', 'dưa chuột',
    'dưa leo', 'bí', 'bí đỏ', 'mướp', 'đậu bắp', 'đậu que', 'giá', 'giá đỗ', 'ngô', 'bắp', 'thì là',
    'húng', 'tía tô', 'kinh giới', 'ngò', 'mùi', 'lá chanh', 'sả', 'chanh', 'cam', 'táo', 'chuối',
    'xoài', 'dưa hấu', 'nho', 'dâu', 'dâu tây', 'lê', 'bưởi', 'đu đủ', 'dứa', 'thơm', 'bơ sáp',
    'trái cây', 'hoa quả',
    'vegetable', 'vegetables', 'veg', 'lettuce', 'cabbage', 'broccoli', 'cauliflower', 'spinach',
    'kale', 'onion', 'onions', 'red onions', 'shallots', 'spring onions', 'scallions', 'garlic',
    'ginger', 'chilli', 'chillies', 'chili', 'bell pepper', 'red pepper', 'green pepper', 'tomato',
    'tomatoes', 'potato', 'potatoes', 'sweet potato', 'carrot', 'carrots', 'mushroom', 'mushrooms',
    'cucumber', 'green beans', 'beansprouts', 'bean sprouts', 'basil', 'coriander', 'cilantro',
    'parsley', 'mint', 'thyme', 'rosemary', 'herbs', 'lemongrass', 'lime', 'limes', 'lemon',
    'lemons', 'apple', 'apples', 'banana', 'bananas', 'orange', 'oranges', 'mango', 'avocado',
    'celery', 'eggplant', 'aubergine', 'zucchini', 'courgette', 'pumpkin', 'squash', 'corn',
    'peas', 'leek', 'leeks', 'fruit', 'berries', 'strawberries', 'grapes', 'pineapple',
  ],
  meat: [
    'thịt', 'thịt bò', 'bò', 'thịt heo', 'thịt lợn', 'heo', 'lợn', 'thịt gà', 'gà', 'ức gà',
    'đùi gà', 'cánh gà', 'vịt', 'sườn', 'ba chỉ', 'thịt băm', 'chả', 'giò', 'xúc xích', 'lạp xưởng',
    'cá', 'cá hồi', 'cá ngừ', 'cá thu', 'cá basa', 'tôm', 'mực', 'cua', 'ghẹ', 'ốc', 'nghêu',
    'ngao', 'sò', 'hến', 'hải sản',
    'meat', 'chicken', 'chicken breast', 'chicken thighs', 'beef', 'minced beef', 'pork',
    'minced pork', 'bacon', 'lamb', 'mutton', 'duck', 'turkey', 'sausage', 'sausages', 'ham',
    'mince', 'fish', 'salmon', 'tuna', 'cod', 'mackerel', 'prawns', 'shrimp', 'squid', 'crab',
    'mussels', 'clams', 'seafood', 'anchovies',
  ],
  chilled: [
    'trứng', 'trứng gà', 'trứng vịt', 'trứng cút', 'sữa', 'sữa tươi', 'sữa chua', 'sữa đặc',
    'phô mai', 'bơ', 'kem', 'váng sữa', 'đậu phụ', 'đậu hũ',
    'egg', 'eggs', 'milk', 'yogurt', 'yoghurt', 'greek yogurt', 'cheese', 'cheddar cheese',
    'parmesan', 'mozzarella', 'butter', 'cream', 'double cream', 'sour cream', 'tofu',
  ],
  dry: [
    'gạo', 'gạo nếp', 'nếp', 'mì', 'mì tôm', 'mì ý', 'miến', 'bún', 'bánh phở', 'phở khô', 'bánh đa',
    'bột', 'bột mì', 'bột năng', 'bột chiên', 'đậu xanh', 'đậu đen', 'đậu đỏ', 'đậu phộng', 'lạc',
    'hạt', 'hạt điều', 'vừng', 'mè', 'bánh mì', 'ngũ cốc', 'yến mạch', 'nước cốt dừa', 'đồ hộp',
    'rice', 'jasmine rice', 'basmati rice', 'pasta', 'spaghetti', 'noodles', 'rice noodles',
    'egg noodles', 'flour', 'plain flour', 'cornflour', 'bread', 'oats', 'cereal', 'beans',
    'kidney beans', 'lentils', 'chickpeas', 'nuts', 'peanuts', 'cashews', 'almonds',
    'sesame seeds', 'coconut milk', 'chopped tomatoes', 'tinned tomatoes', 'canned',
  ],
  seasoning: [
    'muối', 'đường', 'tiêu', 'hạt tiêu', 'nước mắm', 'nước tương', 'xì dầu', 'tương', 'tương ớt',
    'dầu ăn', 'dầu', 'dầu hào', 'dầu mè', 'dầu ô liu', 'giấm', 'bột ngọt', 'mì chính', 'hạt nêm',
    'ngũ vị hương', 'quế', 'hồi', 'sa tế', 'mắm tôm', 'mắm', 'mật ong', 'gia vị', 'bột cà ri', 'cà ri',
    'salt', 'sugar', 'brown sugar', 'pepper', 'black pepper', 'sauce', 'soy sauce', 'fish sauce',
    'oyster sauce', 'hot sauce', 'oil', 'olive oil', 'vegetable oil', 'cooking oil', 'sesame oil',
    'vinegar', 'honey', 'spice', 'spices', 'curry paste', 'thai green curry paste', 'curry powder',
    'stock', 'stock cube', 'cumin', 'paprika', 'cinnamon', 'turmeric', 'seasoning', 'ketchup',
    'mayonnaise', 'mustard', 'thai fish sauce',
  ],
  drinks: [
    'nước', 'nước lọc', 'nước suối', 'nước ngọt', 'nước ép', 'bia', 'rượu', 'trà', 'cà phê', 'cafe',
    'water', 'juice', 'soda', 'beer', 'wine', 'tea', 'coffee', 'drink', 'drinks',
  ],
};

/** Lowercase, accents kept, punctuation as spaces. */
const clean = (text: string) =>
  text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const RULES = Object.entries(WORDS)
  .flatMap(([aisle, words]) =>
    words.map((word) => ({ aisle: aisle as Aisle, word: clean(word), plain: foldText(word) })),
  )
  // Most words first, then longest: the most specific phrase decides.
  .sort((a, b) => b.word.split(' ').length - a.word.split(' ').length || b.word.length - a.word.length);

const has = (text: string, phrase: string) => ` ${text} `.includes(` ${phrase} `);

/**
 * The store section for an item name. Accents decide when typed ("bò" beef, "bơ" butter); a name
 * typed without accents is matched without them.
 */
export function aisleOf(...names: string[]): Aisle {
  for (const name of names) {
    const text = clean(name);
    if (!text) continue;
    const plain = foldText(text) === text;
    for (const rule of RULES) {
      if (has(text, rule.word) || (plain && has(text, rule.plain))) return rule.aisle;
    }
  }
  return 'other';
}
