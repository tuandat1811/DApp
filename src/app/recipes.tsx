import { ComingSoon } from '@/components/coming-soon';

export default function RecipesScreen() {
  return (
    <ComingSoon
      title="Công thức"
      description="Công thức món ăn của riêng bạn."
      planned={[
        'Thêm, sửa, xoá công thức: nguyên liệu và các bước',
        'Nhập công thức từ một đường link',
        'Chế độ nấu ăn: chữ to, hẹn giờ từng bước',
        'Thêm nguyên liệu còn thiếu vào danh sách đi chợ',
      ]}
    />
  );
}
