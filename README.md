# crochet_art
## Environment variables

| Variable | Purpose |
| --- | --- |
| `POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING` | Database |
| `ADMIN_PASSWORD` | Admin login password (use a long, unique one) |
| `ADMIN_JWT_SECRET` | Random secret (32+ chars) used to sign admin sessions. Falls back to `NEXTAUTH_SECRET`. Admin login is disabled if neither is set. |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Customer Google sign-in |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Shop WhatsApp number, e.g. `923001234567` |

Generate a secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## Database changes

After pulling schema changes, update the database (adds columns/tables only, no data is removed):

```
npx prisma db push
```
