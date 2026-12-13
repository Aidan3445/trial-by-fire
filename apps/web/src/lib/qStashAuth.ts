import 'server-only';

import { Receiver } from '@upstash/qstash';
import { NextResponse } from 'next/server';

/**
  * Make sure a cron request came from QStash, by the signature QStash signs
  * every delivery with (QSTASH_CURRENT_SIGNING_KEY / QSTASH_NEXT_SIGNING_KEY,
  * from the QStash console). A matching QSTASH_CRON_SECRET_KEY bearer token is
  * still accepted, for schedules set up before signatures were checked.
  * @returns the 401 response to send, or null to carry on
  */
export async function unauthorizedCronResponse(req: Request) {
  const secret = process.env.QSTASH_CRON_SECRET_KEY;
  if (secret && req.headers.get('authorization') === `Bearer ${secret}`) return null;

  const signature = req.headers.get('upstash-signature');
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (signature && currentSigningKey && nextSigningKey) {
    try {
      const receiver = new Receiver({ currentSigningKey, nextSigningKey });
      await receiver.verify({ signature, body: await req.text() });
      return null;
    } catch (error) {
      console.error('Invalid QStash signature on cron request', error);
    }
  }

  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
