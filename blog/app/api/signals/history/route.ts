import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter';
import { getWeeks } from '@/lib/weekly';
import { API_HEADERS, LICENSE_NOTE } from '@/lib/api';

// Public JSON API: the last 12 weeks of signals, newest first.
// Optional ?weeks=N (1-12, default 12); an invalid value is a 400 with { error }.
export async function GET(request: NextRequest) {
  const rate = checkRateLimit(`signals-history:${getClientIp(request)}`, 180, 60000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { ...API_HEADERS, 'Cache-Control': 'no-store', 'Retry-After': '60' } },
    );
  }

  const rawWeeks = request.nextUrl.searchParams.get('weeks');
  let count = 12;
  if (rawWeeks !== null) {
    const trimmed = rawWeeks.trim();
    if (!/^[0-9]+$/.test(trimmed)) {
      return NextResponse.json(
        { error: `Invalid weeks "${rawWeeks}". Expected an integer between 1 and 12.` },
        { status: 400, headers: API_HEADERS },
      );
    }
    count = Number(trimmed);
    if (!Number.isInteger(count) || count < 1 || count > 12) {
      return NextResponse.json(
        { error: `Invalid weeks "${rawWeeks}". Expected an integer between 1 and 12.` },
        { status: 400, headers: API_HEADERS },
      );
    }
  }

  const all = getWeeks();
  const weeks = all.slice(0, count);
  return NextResponse.json({ weeks, total: all.length, license: LICENSE_NOTE }, { headers: API_HEADERS });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: API_HEADERS });
}
