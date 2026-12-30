import snapshot from './stock-data.json' with { type: 'json' };

const responses: Record<string, unknown> = snapshot;

export default function handler(request: Request) {
  const url = new URL(request.url);
  const encodedPath = url.pathname.replace(/^\/\.netlify\/functions\/stock|^\/api(?=\/|$)/, '');
  let path: string;
  try {
    path = decodeURIComponent(encodedPath).replace(/\/$/, '') || '/';
  } catch {
    return Response.json({ detail: 'Chemin invalide.' }, { status: 400 });
  }

  if (request.method !== 'GET') {
    return Response.json({ detail: 'Cette API est en lecture seule.' }, {
      status: 405,
      headers: { Allow: 'GET' },
    });
  }
  if (!Object.hasOwn(responses, path)) {
    return Response.json({ detail: 'Données introuvables.' }, { status: 404 });
  }

  const data = responses[path];
  if (path.startsWith('/prevision/') && Array.isArray(data)) {
    const days = Number(url.searchParams.get('jours') ?? '14');
    if (!Number.isInteger(days) || days < 1 || days > 60) {
      return Response.json({ detail: 'jours doit être entre 1 et 60' }, { status: 400 });
    }
    return Response.json(data.slice(0, days));
  }
  return Response.json(data);
}
