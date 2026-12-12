import { Check } from 'lucide-react';
import { Copy } from './language';

const counts: Record<string, number> = {
  PLACED: 0,
  CONFIRMED: 1,
  ACCEPTED: 1,
  PROCESSING: 1,
  PACKED: 2,
  READY: 2,
  READY_FOR_DISPATCH: 2,
  READY_FOR_PICKUP: 2,
  DISPATCHED: 3,
  IN_TRANSIT: 3,
  OUT_FOR_DELIVERY: 3,
  DELIVERED: 4,
  PICKED_UP: 3,
  COMPLETED: 4,
};

export default function OrderTracking({ status, packageStatuses = [], pickup, createdAt }: {
  status: string; packageStatuses?: string[]; pickup: boolean; createdAt: string;
}) {
  const parent = counts[status.toUpperCase()];
  if (parent === undefined) return null;
  const activePackages = packageStatuses.map((value) => counts[value.toUpperCase()]).filter((step) => step !== undefined);
  const progress = activePackages.length ? Math.max(parent, Math.min(...activePackages, 3)) : parent;
  const active = pickup ? Math.min(progress, 3) : progress;
  const stages = [
    { en: 'Order placed', hi: 'ऑर्डर हुआ' },
    { en: 'Preparing', hi: 'तैयारी जारी' },
    pickup ? { en: 'Ready for pickup', hi: 'पिकअप के लिए तैयार' } : { en: 'Ready to collect', hi: 'ले जाने के लिए तैयार' },
    ...(!pickup ? [{ en: 'On the way', hi: 'रास्ते में' }] : []),
    pickup ? { en: 'Picked up', hi: 'पिकअप हुआ' } : { en: 'Delivered', hi: 'डिलीवर हुआ' },
  ];

  return (
    <section id="tracking" className="scroll-mt-20 rounded-2xl border border-green-100 bg-[#f7faf5] p-4">
      <h2 className="font-bold text-green-900"><Copy en="Order tracking" hi="ऑर्डर ट्रैक करें" /></h2>
      <ol className={'mt-4 grid gap-1 text-center ' + (pickup ? 'grid-cols-4' : 'grid-cols-5')}>
        {stages.map(({ en, hi }, index) => (
          <li key={en} aria-current={index === active ? 'step' : undefined}
            className={'min-w-0 break-words text-xs leading-tight ' + (index <= active ? 'font-semibold text-green-900' : 'text-gray-500')}>
            <span className={'relative mx-auto mb-2 grid size-7 place-items-center rounded-full border ' +
              (index <= active ? 'border-green-800 bg-green-800 text-white' : 'border-gray-300 bg-white')} aria-hidden="true">
              {index < active ? <Check size={16} /> : index + 1}
            </span>
            <Copy en={en} hi={hi} />
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-gray-600">
        <Copy en="Placed on" hi="ऑर्डर की तारीख" />{' '}
        <time dateTime={createdAt}>{new Date(createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })}</time>
      </p>
    </section>
  );
}
