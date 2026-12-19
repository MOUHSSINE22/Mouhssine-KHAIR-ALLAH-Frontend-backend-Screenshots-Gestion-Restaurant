# Gestion de Restaurant — Laravel 12 & React JS 18

Application web full-stack de gestion de restaurant composée d'une API backend (**Laravel 12**), d'une interface frontend (**React JS 18**), et d'un dossier de captures d'écran illustrant les fonctionnalités.

## Structure du dépôt

* `backend/` — API et logique métier Laravel 12 (`app/`, `config/`, `database/`, `routes/`, `resources/`, `.env`, `.env.example`).
* `frontend/` — Application React JS 18 (`src/`, `public/`, `package.json`, `.env`).
* `ScreenShots projet Laravel 12 & React JS 18/` — Captures d'écran (`Figure 1.jpg` à `Figure 30-3.jpg`).

> Note : `vendor/` et `node_modules/` ne sont pas versionnés afin de garder le dépôt léger ; ils s'installent localement via Composer et npm.

## Installation et démarrage

### 1. Backend (Laravel 12)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
