LOOPZLX Blog module (v7.6.0 integration)
========================================
Entry pages:
- blog/index.html: listing, search and category filtering
- blog/article.html?id=<post-id>: article and local comments
- blog/admin.html: browser-local editor, publish/draft toggling, JSON import/export

The module inherits palette variables from ../css/style.css and does not alter the homepage layout.
Current milestone is the client-side functional prototype: data is stored in browser localStorage.
It is NOT yet a production multi-user CMS. Durable server-side data, administrator authentication,
image upload, server moderation, RSS, scheduled publishing, SEO dynamic metadata and PostgreSQL
API need the Vercel server/API and database credentials/configuration. Do not expose secrets in
static files. Deploy this static module on GitHub Pages for preview, or Vercel as part of the
follow-up backend integration.
