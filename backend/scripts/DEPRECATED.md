# Deprecated Files

This folder contains old MongoDB-based scripts that are no longer used.

## Active Seed Script
Use `database/seed.js` instead for PostgreSQL:
```bash
$env:DB_PASSWORD="admin"; npm run db:seed
```

## Why Changed?
- **Old:** MongoDB (unsupported in this project)
- **New:** PostgreSQL (current database)

All necessary seeding is now handled by `database/seed.js`
