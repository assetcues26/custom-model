# AssetCues Vision Analysis

Web page for the AssetCues asset model. Upload an asset photo and a barcode photo; it shows the asset, description, brand, condition and barcode, and the report can be printed.

The page has no server of its own. It sends the photos from the browser straight to the model API, which currently runs in Google Colab (Cell 17 of the training notebook).

## Run it on your computer

Needs Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the address it shows (usually `http://localhost:5173`).

## Connect to the model

1. Run the notebook in Colab up to Cell 17 and copy the address it prints.
2. In the page, click the gear icon, paste the address, click **Test connection**, then **Save**.

The address is saved in that browser only. It can change each time Colab restarts.

## Password

```bash
npm run set-password
```

This writes only a hash of the password to `src/config/access.js`. Commit that file, because the deployed page needs it.

The password is a soft lock for the page. It does not protect the model API: anyone who has the model address can use it. Use a strong password and keep this repository private.

## Settings

All settings are optional; see `.env.example`. `.env` and `.env.local` are never committed. Every `VITE_` value ends up in the page, so never put a secret in one.

## Deploy to Vercel

1. In Vercel, import the GitHub repository. It detects Vite: build command `npm run build`, output folder `dist`.
2. No environment variables are needed. For a permanent model server, set `VITE_API_URL` and redeploy.
3. Add the page's address (for example `https://your-project.vercel.app`, no slash at the end) to `allow_origins` in Cell 17 and rerun the cell. Without this, the browser blocks the model's answers.

Vercel preview links have different addresses, so use the production address.

## Folders

```
src/
├── components/   page steps, result screen, header, sign-in wrapper
├── config/       password hash
├── services/     request to the model API
├── signin/       animated sign-in screen
├── styles/       page styles
└── utils/        password check, model address, result clean-up
scripts/          set-password, favicon maker
```
