import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const webhook = process.env.BODHI_ENQUIRY_WEBHOOK_URL;
  const token = process.env.BODHI_ENQUIRY_WEBHOOK_TOKEN;
  if (!webhook?.startsWith('https://') || !token) {
    return NextResponse.json({ error: 'Online submission is unavailable. Please use the email option.' }, { status: 503 });
  }

  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const raw = await request.text();
  if (raw.length > 4000) return NextResponse.json({ error: 'Enquiry is too long.' }, { status: 413 });

  try {
    const { fields, key } = JSON.parse(raw);
    if (!fields || typeof key !== 'string' || !/^[0-9a-f-]{36}$/i.test(key)) {
      return NextResponse.json({ error: 'Invalid enquiry.' }, { status: 400 });
    }

    const supplier = fields.purpose === 'Become a supplier';
    const required = ['name', 'organization', 'email', 'product', 'quantity', 'country', 'destination'];
    if ((!supplier && fields.purpose !== 'Request a bulk quote') ||
      required.some((field) => typeof fields[field] !== 'string' || !fields[field].trim()) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
      return NextResponse.json({ error: 'Complete all required fields with a valid email address.' }, { status: 400 });
    }

    const reference = randomUUID();
    const allowed = [...required, 'purpose', 'phone', 'deliveryWindow', 'fulfilment', 'details'];
    const enquiry = Object.fromEntries(allowed.map((field) => [field, typeof fields[field] === 'string' ? fields[field].trim() : '']));
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, 'Idempotency-Key': key },
      body: JSON.stringify({ reference: key, requestId: reference, enquiry }),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error('Enquiry delivery failed');
    return NextResponse.json({ reference: key }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to submit the enquiry. Please retry or use email.' }, { status: 502 });
  }
}
