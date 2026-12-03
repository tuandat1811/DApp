import { ComingSoon } from '@/components/coming-soon';

export default function FridgeScreen() {
  return (
    <ComingSoon
      title="Tủ lạnh"
      description="Theo dõi những gì đang có trong tủ lạnh, ngăn đá và tủ bếp."
      planned={[
        'Thêm nguyên liệu kèm số lượng và hạn sử dụng',
        'Nhắc khi đồ sắp hết hạn',
        'Quét mã vạch để thêm nhanh',
      ]}
    />
  );
}
