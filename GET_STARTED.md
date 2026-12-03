## Get started

Requires Node.js 22.5 or newer (the note store uses the built-in `node:sqlite` module).

- Copy `.env.example` to `.env`
- Run `npm install`
- Run `npm run all` and open http://localhost:5173/demo

alternatively: for cleaner logs
- Run `npm run api` in one terminal
- Run `npm run dev` in a second terminal and open the URL

## Ports

The API reads `PORT` from `.env` (defaults to `3001`). Vite proxies `/api` to
that same port, so change `PORT` in `.env` if `3001` is taken.

## MySQL

MySQL is only needed for the database-backed blog/auth tables (`database/schema.sql`).
The notes workspace uses a local SQLite file and runs without MySQL.

- install mysql
- `systemctl start mysql` (might need sudo)
- install client: DataGrip by JetBrains or XAMPP
- Create the database, then run `database/schema.sql`

