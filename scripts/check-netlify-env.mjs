const value = process.env.VITE_CONVEX_URL?.trim();

if (!value) {
  console.error('Netlify build requires VITE_CONVEX_URL. Set it to the production Convex cloud URL in Netlify environment variables.');
  process.exit(1);
}

let url;
try {
  url = new URL(value);
} catch {
  console.error('VITE_CONVEX_URL must be a valid HTTPS URL.');
  process.exit(1);
}

if (
  url.protocol !== 'https:' ||
  !url.hostname ||
  url.username ||
  url.password ||
  url.pathname !== '/' ||
  url.search ||
  url.hash ||
  ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
) {
  console.error('VITE_CONVEX_URL must be a public HTTPS Convex cloud origin without a path, query, or fragment.');
  process.exit(1);
}
