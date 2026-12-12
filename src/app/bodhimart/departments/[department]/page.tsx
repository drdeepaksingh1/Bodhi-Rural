import { notFound } from 'next/navigation';
import Storefront from '../../Storefront';
import { buyerDepartments } from '../../buyer-layout-routes';

export const revalidate = 45;
export const dynamicParams = false;

export function generateStaticParams() {
  return buyerDepartments.map((department) => ({ department }));
}

export default async function DepartmentPage({ params }: {
  params: Promise<{ department: string }>;
}) {
  const { department } = await params;
  const active = buyerDepartments.find((item) => item === department);
  if (!active) notFound();
  return <Storefront active={active} />;
}
