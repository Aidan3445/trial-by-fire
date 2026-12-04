import { NextResponse } from 'next/server';
import { unauthorizedCronResponse } from '~/lib/qStashAuth';
import { scheduleUpcomingDraftNotifications } from '~/services/notifications/reminders/cron';

export async function POST(req: Request) {
  const unauthorized = await unauthorizedCronResponse(req);
  if (unauthorized) return unauthorized;

  try {
    const result = await scheduleUpcomingDraftNotifications();
    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    console.error('Failed to schedule episode notifications', e);
    return NextResponse.json({ error: 'An error occurred while scheduling notifications.' }, { status: 500 });
  }
}
