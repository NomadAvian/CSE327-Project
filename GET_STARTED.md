## Get started

Requires Node.js 22.5 or newer

- Copy `.env.example` to `.env`
- Run `npm install`
- Run `npm run all` and open http://localhost:5173/login

alternatively: for cleaner logs
- Run `npm run api` in one terminal
- Run `npm run dev` in a second terminal and open the URL

## Ports

The API reads `PORT` from `.env` (defaults to `3001`). Vite proxies `/api` to that same port.

## MySQL

- install mysql
- `systemctl start mysql` (might need sudo)
- install client: DataGrip by JetBrains or XAMPP
- Create the database with name "andesite", and run `database/schema.sql` as query
- Optional dev data: run `database/seed_blog.sql` to add three users with pass `12345678`) with one published post each
