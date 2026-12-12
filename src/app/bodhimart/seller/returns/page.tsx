import { redirect } from 'next/navigation';

export default function SellerReturnsPage() {
  redirect('/bodhimart/seller/orders?stage=returns');
}
