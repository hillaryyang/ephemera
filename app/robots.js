// A personal archive has no business in search results.
export default function robots() {
  return {
    rules: { userAgent: '*', disallow: '/' },
  };
}
