#!/bin/sh
set -e

if [ "$1" = "node" ] && [ "$2" = "src/server.js" ]; then
  echo "Waiting for database..."
  # A simple retry loop for Prisma to be able to connect
  RETRIES=5
  until npx prisma db push --accept-data-loss || [ $RETRIES -eq 0 ]; do
    echo "Waiting for database server, $((RETRIES)) remaining attempts..."
    RETRIES=$((RETRIES - 1))
    sleep 2
  done

  if [ $RETRIES -eq 0 ]; then
    echo "Database connection failed after multiple attempts."
    exit 1
  fi

  echo "Database schema pushed."

  echo "Seeding the database..."
  npm run db:seed
  echo "Database seeded."
fi

echo "Starting the application..."
exec "$@"
