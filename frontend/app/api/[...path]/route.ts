import { NextRequest, NextResponse } from 'next/server';

const publicApiUrl = process.env.NEXT_PUBLIC_API_URL || '';
const BACKEND_BASE_URL = (
  process.env.BACKEND_API_URL ||
  (publicApiUrl.startsWith('http://') || publicApiUrl.startsWith('https://') ? publicApiUrl : '') ||
  'http://127.0.0.1:8000'
).replace(/\/$/, '');

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const targetUrl = `${BACKEND_BASE_URL}/api/${path.join('/')}${request.nextUrl.search}`;

  const headers = new Headers();
  const forwardHeaders = ['accept', 'authorization', 'content-type', 'cookie', 'x-forwarded-for'];
  for (const name of forwardHeaders) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const hasBody = !['GET', 'HEAD'].includes(request.method.toUpperCase());
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let backendResponse: Response;
  try {
    backendResponse = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
    });
  } catch {
    return NextResponse.json(
      {
        detail:
          'Unable to reach the authentication server. Ensure the FastAPI backend is running on port 8000.',
      },
      { status: 502 }
    );
  }

  const responseHeaders = new Headers();
  const contentType = backendResponse.headers.get('content-type');
  if (contentType) responseHeaders.set('content-type', contentType);

  const setCookies =
    typeof backendResponse.headers.getSetCookie === 'function'
      ? backendResponse.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }
  if (setCookies.length === 0) {
    const singleCookie = backendResponse.headers.get('set-cookie');
    if (singleCookie) responseHeaders.append('set-cookie', singleCookie);
  }

  const responseBody = await backendResponse.arrayBuffer();
  return new NextResponse(responseBody, {
    status: backendResponse.status,
    headers: responseHeaders,
  });
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}
