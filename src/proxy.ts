import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { userOfToken } from './lib/authUser';

const currentUser = (request: NextRequest) => userOfToken(request.cookies.get('access_token')?.value);

/* -------------------------------------------------------------------------- */
/*                              /api/admin access                             */
/* -------------------------------------------------------------------------- */
// Everything under /api/admin needs a logged-in Admin, except the few endpoints
// the storefront itself calls.

// Read-only data the storefront shows to every visitor
const PUBLIC_READ = ['setting', 'categories', 'brands', 'sliders', 'faqs', 'site-content'];

// Things a visitor (guest checkout included) is allowed to submit
const PUBLIC_CREATE = ['orders', 'request-quote'];

type ApiAccess = 'public' | 'auth' | 'self' | 'admin';

function apiAccess(method: string, segments: string[]): ApiAccess {
  const [resource, id, ...rest] = segments;

  if (method === 'GET' && PUBLIC_READ.includes(resource)) return 'public';
  if (method === 'POST' && PUBLIC_CREATE.includes(resource) && !id) return 'public';

  // A single order by id: requires login (owner or admin verified in route handler)
  if (method === 'GET' && resource === 'orders' && id && rest.length === 0) return 'auth';

  // A customer reading or updating their own profile
  if (resource === 'users' && id && rest.length === 0 && ['GET', 'PATCH', 'PUT'].includes(method)) return 'self';

  return 'admin';
}

const deny = (status: 401 | 403) =>
  NextResponse.json(
    { success: false, message: status === 401 ? 'Unauthorized: please log in' : 'Forbidden: admin access required' },
    { status }
  );

async function guardAdminApi(request: NextRequest) {
  const segments = request.nextUrl.pathname.replace(/^\/api\/admin\/?/, '').split('/').filter(Boolean);
  const access = apiAccess(request.method, segments);

  if (access === 'public') return NextResponse.next();

  let user;
  try {
    user = await currentUser(request);
  } catch (error) {
    // Not a 401: the admin is still logged in, the database just did not answer
    console.error('Login check failed:', error);
    return NextResponse.json({ success: false, message: 'The database did not answer. Please try again.' }, { status: 503 });
  }
  if (!user) return deny(401);
  if (user.role === 'Admin') return NextResponse.next();
  if (access === 'auth') return NextResponse.next();
  if (access === 'self' && user.id && user.id === segments[1]) return NextResponse.next();

  return deny(403);
}

/* -------------------------------------------------------------------------- */
/*                                   Proxy                                    */
/* -------------------------------------------------------------------------- */

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/admin')) {
    return guardAdminApi(request);
  }

  let user;
  try {
    user = await currentUser(request);
  } catch {
    // The database did not answer. The page itself holds no data: it says so when it asks for it
    return NextResponse.next();
  }

  if (!user) {
    const response = NextResponse.redirect(new URL('/user-auth', request.url));
    response.cookies.delete('access_token'); // expired, or of a user who is banned
    return response;
  }

  // Protect admin route
  if (pathname.startsWith('/admin') && user.role !== 'Admin') {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  // Protect dashboard route
  if (pathname.startsWith('/dashboard') && !user.role) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

// See "Matching Paths" below to learn more
export const config = {
  matcher: ['/admin/:path*', '/dashboard/:path*', '/api/admin/:path*'],
}
