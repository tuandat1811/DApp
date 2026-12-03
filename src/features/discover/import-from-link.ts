import { Platform } from 'react-native';

import type { RecipeInput } from '@/features/recipes/recipe-repository';

import { parseRecipePage, type ImportedRecipe } from './recipe-page';

/** Downloads a recipe page and reads its recipe data. Throws an Error with a message for people. */
export async function fetchRecipeFromLink(link: string): Promise<{ recipe: ImportedRecipe; url: string }> {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new Error('Đường link không hợp lệ. Hãy dán cả "https://…".');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('Chỉ nhập được từ link bắt đầu bằng http:// hoặc https://.');
  }

  let html: string;
  try {
    const res = await fetch(url.toString(), { headers: { Accept: 'text/html' } });
    if (!res.ok) throw new Error(`Trang trả về lỗi ${res.status}.`);
    html = await res.text();
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Trang trả về')) throw err;
    throw new Error(
      Platform.OS === 'web'
        ? 'Không tải được trang. Trên bản web, đa số trang web chặn việc tải từ trình duyệt. Hãy nhập trên app điện thoại.'
        : 'Không tải được trang. Kiểm tra kết nối mạng và đường link.',
    );
  }

  const recipe = parseRecipePage(html);
  if (!recipe) {
    throw new Error('Trang này không có dữ liệu công thức mà app đọc được. Bạn có thể tự thêm ở tab Công thức.');
  }
  return { recipe, url: url.toString() };
}

export function importedToRecipeInput(recipe: ImportedRecipe, url: string): RecipeInput {
  return {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    ingredients: recipe.ingredients.map((i) => ({ ...i, optional: false })),
    steps: recipe.steps,
    origin: { source: 'url', externalId: null, sourceUrl: url, imageUri: recipe.imageUrl },
  };
}
