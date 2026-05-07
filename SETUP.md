# PayTrack Setup Guide

## 1. Install dependencies
```bash
npm install
```

## 2. Set up Supabase
1. Go to [supabase.com](https://supabase.com) and create a free project
2. In your project, go to **SQL Editor** and run the contents of `supabase/schema.sql`
3. Copy your project URL and anon key from **Settings > API**

## 3. Configure environment
```bash
cp .env.local.example .env.local
# Edit .env.local and paste your Supabase URL and anon key
```

## 4. Run locally
```bash
npm run dev
# Open http://localhost:3000
```

## 5. Deploy to Vercel
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy (follow prompts)
vercel

# Add env vars in Vercel dashboard:
# NEXT_PUBLIC_SUPABASE_URL
# NEXT_PUBLIC_SUPABASE_ANON_KEY

# Future deploys: just push to your git repo
```

## Auth setup in Supabase
In Supabase Dashboard > Authentication > URL Configuration:
- Site URL: `https://your-app.vercel.app`
- Redirect URLs: `https://your-app.vercel.app/**`

For magic links to work, also add `http://localhost:3000/**` to Redirect URLs during development.
