'use server';

import { deliveryCoverage } from '../../lib/bodhimart/delivery-coverage';

export async function checkGroceryCoverage(pin: string) {
  return deliveryCoverage(typeof pin === 'string' ? pin : undefined);
}
