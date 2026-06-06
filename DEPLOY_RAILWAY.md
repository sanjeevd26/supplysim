# Deploying SupplySim to Railway

Railway is a cloud platform that can host SupplySim reliably (unlike Replit, it stays on 24/7 without sleeping).

**Time required: about 20–30 minutes**

---

## Prerequisites

Before you start, make sure you have:
- A GitHub account (free at github.com)
- This codebase pushed to a GitHub repository
- Your Neon database URL (the same one you used on Replit)

---

## Step 1: Push the code to GitHub

If you haven't already, push this project to GitHub:
1. Go to [github.com](https://github.com) and create a new repository called `supplysim`
2. In your project folder, open a terminal and run:
   ```
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/supplysim.git
   git push -u origin main
   ```

---

## Step 2: Create a Railway account and project

1. Go to [railway.app](https://railway.app) and click **Start a New Project**
2. Sign in with your GitHub account
3. Click **Deploy from GitHub repo**
4. Select your `supplysim` repository
5. Railway will automatically detect the project type and start building

---

## Step 3: Set up environment variables

After connecting the repository, click on your project → **Variables** tab, then add these:

| Variable Name | Value | Required? |
|---|---|---|
| `DATABASE_URL` | Your Neon database URL (starts with `postgresql://`) | ✅ Yes |
| `SESSION_SECRET` | Any long random string (e.g. 64 random characters) | ✅ Yes |
| `GOOGLE_GENAI_API_KEY` | Your Google Gemini API key | For AI teams |
| `SENDGRID_API_KEY` | Your SendGrid API key | For emails |
| `SENDGRID_FROM_EMAIL` | Your verified sender email | For emails |

**To generate SESSION_SECRET:** Go to [generate-random.org/string](https://generate-random.org/string) and generate a 64-character string.

Railway automatically sets `NODE_ENV=production` and `PORT=5000`.

---

## Step 4: Run the database migration

The first time you deploy, you need to set up the database tables:

1. In Railway, go to your project → click on your service → **Settings**
2. Under **Deploy**, temporarily change the **Start Command** to:
   ```
   npm run db:push
   ```
3. Click **Deploy** and wait for it to complete
4. Change the **Start Command** back to:
   ```
   npm run start
   ```
5. Click **Deploy** again

---

## Step 5: Verify the deployment

1. Railway will give you a URL like `supplysim.up.railway.app`
2. Open this URL in your browser — you should see the SupplySim login page
3. Log in with the admin credentials you set during game setup

---

## Step 6: Get a custom domain (optional)

If you want a proper URL like `supplysim.yourdomain.com`:
1. Go to your Railway project → **Settings** → **Domains**
2. Click **Add Custom Domain**
3. Follow Railway's instructions to point your domain to Railway

---

## Keeping the app running

Railway's Hobby plan ($5/month) keeps your app running 24/7 with no sleep.
The free tier has limited hours per month.

---

## Troubleshooting

**App won't start:** Check the **Logs** tab in Railway for error messages. The most common cause is a missing environment variable.

**Database error:** Make sure your `DATABASE_URL` is correct and includes `?sslmode=require` at the end if using Neon.

**Can't log in:** The admin user is created automatically on first startup. Check your `seedAdmin.ts` for the default credentials.
