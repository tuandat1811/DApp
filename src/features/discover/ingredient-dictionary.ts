import { foldText } from '@/lib/text';

/**
 * Common ingredients in Vietnamese and as TheMealDB names them.
 * Used both ways: to search TheMealDB with what is in the fridge, and to store
 * recipes saved from TheMealDB under the Vietnamese name, so they match the fridge.
 * The first Vietnamese name of a row is the one saved; the others are accepted when searching.
 */
const PAIRS: { vi: string[]; en: string[]; /** English name for display when not en[0]. */ display?: string }[] = [
  { vi: ['trứng gà', 'trứng'], en: ['Egg', 'Eggs'], display: 'Eggs' },
  { vi: ['thịt gà', 'gà', 'ức gà'], en: ['Chicken', 'Chicken Breast', 'Chicken Breasts', 'Chicken Thighs'] },
  { vi: ['thịt bò', 'bò'], en: ['Beef', 'Minced Beef', 'Beef Brisket'] },
  { vi: ['thịt heo', 'thịt lợn', 'heo', 'lợn'], en: ['Pork', 'Pork Chops', 'Minced Pork'] },
  { vi: ['ba chỉ', 'thịt ba chỉ'], en: ['Bacon', 'Pork Belly'] },
  { vi: ['tôm'], en: ['Prawns', 'King Prawns', 'Raw King Prawns'] },
  { vi: ['cá hồi'], en: ['Salmon'] },
  { vi: ['cá ngừ'], en: ['Tuna'] },
  { vi: ['mực'], en: ['Squid'] },
  { vi: ['đậu phụ', 'đậu hũ'], en: ['Tofu'] },
  { vi: ['hành tây'], en: ['Onion', 'Onions', 'Red Onions'] },
  { vi: ['hành lá'], en: ['Spring Onions', 'Scallions'] },
  { vi: ['tỏi'], en: ['Garlic', 'Garlic Clove'] },
  { vi: ['gừng'], en: ['Ginger'] },
  { vi: ['ớt'], en: ['Chilli', 'Red Chilli', 'Green Chilli'] },
  { vi: ['cà chua'], en: ['Tomatoes', 'Tomato', 'Cherry Tomatoes'] },
  { vi: ['khoai tây'], en: ['Potatoes', 'Potato'] },
  { vi: ['cà rốt'], en: ['Carrots', 'Carrot'] },
  { vi: ['bắp cải'], en: ['Cabbage'] },
  { vi: ['nấm'], en: ['Mushrooms'] },
  { vi: ['dưa chuột', 'dưa leo'], en: ['Cucumber'] },
  { vi: ['ớt chuông'], en: ['Red Pepper', 'Green Pepper', 'Yellow Pepper'], display: 'Bell pepper' },
  { vi: ['rau chân vịt', 'cải bó xôi'], en: ['Spinach'] },
  { vi: ['bông cải xanh', 'súp lơ xanh'], en: ['Broccoli'] },
  { vi: ['chanh'], en: ['Lime', 'Lemon'] },
  { vi: ['gạo', 'cơm'], en: ['Rice', 'Jasmine Rice'] },
  { vi: ['mì', 'mì ý'], en: ['Spaghetti', 'Pasta', 'Noodles'], display: 'Noodles' },
  { vi: ['bột mì'], en: ['Flour', 'Plain Flour'] },
  { vi: ['sữa'], en: ['Milk'] },
  { vi: ['bơ'], en: ['Butter'] },
  { vi: ['phô mai'], en: ['Cheese', 'Cheddar Cheese', 'Parmesan'] },
  { vi: ['đường'], en: ['Sugar', 'Brown Sugar'] },
  { vi: ['muối'], en: ['Salt'] },
  { vi: ['tiêu'], en: ['Black Pepper', 'Pepper'] },
  { vi: ['nước mắm'], en: ['Fish Sauce'] },
  { vi: ['nước tương', 'xì dầu'], en: ['Soy Sauce'] },
  { vi: ['dầu hào'], en: ['Oyster Sauce'] },
  { vi: ['dầu ăn'], en: ['Vegetable Oil', 'Sunflower Oil', 'Oil'], display: 'Cooking oil' },
  { vi: ['dầu mè', 'dầu vừng'], en: ['Sesame Seed Oil', 'Sesame Oil'], display: 'Sesame oil' },
  { vi: ['bột bắp', 'bột năng'], en: ['Cornstarch', 'Corn Starch', 'Starch'] },
  { vi: ['giá đỗ', 'giá'], en: ['Bean Sprouts'] },
  { vi: ['nước'], en: ['Water'] },
  { vi: ['dầu ô liu'], en: ['Olive Oil'] },
  { vi: ['nước cốt dừa'], en: ['Coconut Milk'] },
  { vi: ['rau mùi', 'ngò'], en: ['Coriander', 'Cilantro'] },
  // Meat and seafood
  { vi: ['thịt vịt', 'vịt'], en: ['Duck', 'Duck Legs'] },
  { vi: ['thịt cừu', 'cừu'], en: ['Lamb', 'Lamb Mince'] },
  { vi: ['xúc xích'], en: ['Sausages'] },
  { vi: ['giăm bông', 'thịt nguội'], en: ['Ham'] },
  { vi: ['cá thu'], en: ['Mackerel'] },
  { vi: ['cá tuyết'], en: ['Cod'] },
  { vi: ['cá mòi'], en: ['Sardines'] },
  { vi: ['cá trắng', 'phi lê cá'], en: ['White Fish', 'White Fish Fillets'] },
  { vi: ['nghêu', 'ngao'], en: ['Clams'] },
  { vi: ['vẹm', 'chem chép'], en: ['Mussels'] },
  { vi: ['hàu'], en: ['Oysters'] },
  // Vegetables and herbs
  { vi: ['quả bơ', 'trái bơ'], en: ['Avocado'] },
  { vi: ['bí đỏ', 'bí ngô'], en: ['Pumpkin', 'Butternut Squash'] },
  { vi: ['bí ngòi', 'bí xanh'], en: ['Zucchini', 'Courgettes'] },
  { vi: ['cà tím'], en: ['Aubergine', 'Egg Plants'] },
  { vi: ['khoai lang'], en: ['Sweet Potatoes'] },
  { vi: ['xà lách', 'rau xà lách', 'rau diếp'], en: ['Lettuce'] },
  { vi: ['đậu que', 'đậu cô ve'], en: ['Green Beans'] },
  { vi: ['đậu hà lan'], en: ['Peas', 'Frozen Peas'] },
  { vi: ['ngô', 'bắp', 'bắp ngô'], en: ['Sweetcorn'] },
  { vi: ['cần tây'], en: ['Celery'] },
  { vi: ['tỏi tây', 'boa rô'], en: ['Leek'] },
  { vi: ['hành tím', 'hành khô'], en: ['Shallots'] },
  { vi: ['cải xoăn'], en: ['Kale'] },
  { vi: ['cải làn'], en: ['Chinese Broccoli'] },
  { vi: ['nấm hương', 'nấm đông cô'], en: ['Shiitake Mushrooms'] },
  { vi: ['húng quế', 'rau quế'], en: ['Basil', 'Basil Leaves'] },
  { vi: ['bạc hà', 'rau bạc hà'], en: ['Mint'] },
  { vi: ['nghệ'], en: ['Turmeric'] },
  { vi: ['quế'], en: ['Cinnamon', 'Cinnamon Stick'] },
  { vi: ['hoa hồi', 'hồi'], en: ['Star Anise'] },
  // Fruit
  { vi: ['táo'], en: ['Apples', 'Apple'], display: 'Apples' },
  { vi: ['chuối'], en: ['Banana'] },
  { vi: ['cam'], en: ['Orange'] },
  { vi: ['lê'], en: ['Pears'] },
  { vi: ['dâu tây', 'dâu'], en: ['Strawberries'] },
  { vi: ['việt quất'], en: ['Blueberries'] },
  // Pantry
  { vi: ['bún', 'bánh phở', 'phở'], en: ['Rice Noodles', 'Rice Vermicelli', 'Rice Stick Noodles'] },
  { vi: ['bánh mì'], en: ['Bread'] },
  { vi: ['sữa chua'], en: ['Yogurt', 'Greek Yogurt'] },
  { vi: ['kem tươi', 'kem béo'], en: ['Cream', 'Double Cream', 'Heavy Cream'] },
  { vi: ['sữa đặc'], en: ['Condensed Milk'] },
  { vi: ['mật ong'], en: ['Honey'] },
  { vi: ['giấm', 'dấm'], en: ['Vinegar', 'White Vinegar', 'Rice Vinegar'] },
  { vi: ['đậu phộng', 'lạc'], en: ['Peanuts'] },
  { vi: ['hạt điều'], en: ['Cashew Nuts', 'Cashews'] },
  { vi: ['hạnh nhân'], en: ['Almonds', 'Flaked Almonds'] },
  { vi: ['yến mạch'], en: ['Oats', 'Rolled Oats'] },
  { vi: ['đậu gà'], en: ['Chickpeas'] },
  { vi: ['sô cô la', 'socola'], en: ['Dark Chocolate', 'Milk Chocolate'], display: 'Chocolate' },
  { vi: ['tương ớt'], en: ['Sriracha', 'Hotsauce'], display: 'Chilli sauce' },
];

type Pair = (typeof PAIRS)[number];

const viKey = (name: string) => name.normalize('NFC').trim().toLowerCase();

/** Vietnamese names as written ("bò", "bơ"). */
const byVi = new Map<string, Pair>();
/**
 * The same names without accents, for names typed without them ("trung ga").
 * Accents matter: "bò" (beef) and "bơ" (butter) are both "bo", so a key shared by two
 * different rows is dropped (null) and only the exact spelling finds them.
 */
const byViFolded = new Map<string, Pair | null>();
const byEn = new Map<string, Pair>();
for (const pair of PAIRS) {
  for (const v of pair.vi) {
    byVi.set(viKey(v), pair);
    const folded = foldText(v);
    const seen = byViFolded.get(folded);
    byViFolded.set(folded, seen === undefined || seen === pair ? pair : null);
  }
  // The display name ("Cooking oil") must map back too: it is what the person sees and edits.
  for (const e of [...pair.en, ...(pair.display ? [pair.display] : [])]) byEn.set(e.toLowerCase(), pair);
}

function lookupVi(name: string): Pair | undefined {
  return byVi.get(viKey(name)) ?? byViFolded.get(foldText(name)) ?? undefined;
}

/**
 * TheMealDB's name for a stored ingredient: "Trứng gà" → "Egg", "eggs" → "Egg". A name typed in
 * English that the list does not know is passed on as TheMealDB writes names ("avocado" →
 * "Avocado"). Null for a Vietnamese name the list does not know: TheMealDB has no such name.
 */
export function toMealDbIngredient(name: string): string | null {
  const pair = lookupVi(name) ?? lookupEn(name);
  if (pair) return pair.en[0];
  const english = name.normalize('NFC').trim();
  if (!/^[a-z][a-z '-]*$/i.test(english)) return null;
  return english.toLowerCase().replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase());
}

/** "trứng gà" → "Eggs", for showing a Vietnamese name in English; null when unknown. */
export function toEnglishIngredient(vietnameseName: string): string | null {
  const pair = lookupVi(vietnameseName);
  if (!pair) return null;
  // Sentence case, like every other name in the app: "Oyster Sauce" → "Oyster sauce".
  const name = pair.display ?? pair.en[0];
  return name.charAt(0) + name.slice(1).toLowerCase();
}

/** Words that describe an ingredient without changing what it is. */
const DESCRIPTORS = new Set([
  'fresh', 'dried', 'dry', 'large', 'medium', 'small', 'yellow', 'white', 'boneless', 'skinless',
  'raw', 'whole', 'ground', 'chopped', 'minced', 'extra', 'virgin', 'freshly', 'cracked', 'uncooked',
]);

function lookupEn(name: string) {
  const key = name.trim().toLowerCase();
  return byEn.get(key) ?? (key.endsWith('s') ? byEn.get(key.slice(0, -1)) : undefined) ?? byEn.get(key + 's');
}

/**
 * "Chicken Breast" → "thịt gà"; also matches after dropping
 * describing words ("medium yellow onion" → "hành tây"). Unknown names come back unchanged.
 */
export function toVietnameseIngredient(englishName: string): string {
  const exact = lookupEn(englishName);
  if (exact) return exact.vi[0];
  const core = englishName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w && !DESCRIPTORS.has(w))
    .join(' ');
  return (core && lookupEn(core)?.vi[0]) ?? englishName.trim();
}
