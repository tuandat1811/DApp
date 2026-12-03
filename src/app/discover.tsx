import { ComingSoon } from '@/components/coming-soon';

export default function DiscoverScreen() {
  return (
    <ComingSoon
      title="Khám phá"
      description="Gợi ý món ăn từ những gì đang có trong tủ lạnh."
      planned={[
        'Tìm công thức trên mạng theo nguyên liệu',
        'Xếp theo số nguyên liệu bạn đã có',
        'Lưu công thức gợi ý về máy',
      ]}
    />
  );
}
