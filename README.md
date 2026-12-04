# HyperKool by Hayagreeva — website and admin

Static multi-page site for HyperKool direct-to-chip liquid cooling, with a Firebase-backed admin portal for products, form-factor enquiries and customer contacts.

- Live: https://hyperkool-preview.web.app (custom domains: hayagreevaenergy.com, hyperkool.ai)
- Hosting, database and sign-in: Firebase project `free-8aeab`, hosting site `hyperkool-preview`

## Layout

```
src/
  layout.html          shared <head>, header, nav and footer
  pages/*.html         one file per page (header comment sets title, description, extra scripts)
  assets/              CSS, JS, images
    site.js            nav, reveal, calculator, upload + contact forms
    reels.js           animated product reels (canvas)
    backend.js         Firebase config + saveQuery / saveContact
  admin/               admin portal (/admin): dashboard, queries, contacts, products
build.py               builds src/ into public/
firebase.json          hosting config (clean URLs, cache headers, noindex on /admin)
firestore.rules        security rules
```

`public/` is generated: don't edit it by hand.

## Build and preview

```
python build.py
python -m http.server 5173 --directory public
```

Then open http://localhost:5173.

## Deploy

Needs the Firebase CLI (`npm i -g firebase-tools`) and a login with access to `free-8aeab`.

```
firebase deploy --only hosting            # runs build.py first (predeploy)
firebase deploy --only firestore:rules
```

## Admin portal

`/admin` signs in with Firebase Authentication (email/password). Only the admin email set in `firestore.rules` and `src/admin/admin.js` (`ADMIN_EMAIL`) can read or change data. Website visitors can only create new enquiries and contact messages.

Data lives in Firestore:

| Collection | What |
|---|---|
| `queries` | Upload Form Factor requests from the website |
| `contacts` | Contact Us messages and customers added by the team |
| `products` | Product catalogue (admin records) |
| `meta` | Admin bookkeeping |

The Firebase web config in `src/assets/backend.js` is public by design; access is controlled by `firestore.rules`.
