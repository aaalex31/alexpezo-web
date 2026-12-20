// Subdominio portafolio.alexpezo.com: sirve la carpeta /portafolio (versión para empleadores).
// Va en middleware porque los rewrites de vercel.json no aplican cuando existe un archivo con esa ruta (p. ej. index.html).
export const config = { matcher: '/((?!assets/|_vercel|support\\.js|favicon|apple-touch-icon|robots\\.txt).*)' };

export default function middleware(request) {
  const url = new URL(request.url);
  if (url.hostname !== 'portafolio.alexpezo.com') return;
  if (url.pathname === '/portafolio' || url.pathname.startsWith('/portafolio/')) return;
  const target = new URL(url);
  target.pathname = url.pathname === '/' ? '/portafolio' : '/portafolio' + url.pathname;
  return new Response(null, { headers: { 'x-middleware-rewrite': target.toString() } });
}
