# VaultCloud – CI/CD Pipeline Setup Guide

## Overview

This document explains how to activate and configure the CI/CD pipeline for VaultCloud.

---

## 📁 Files Created

```
.github/
  workflows/
    ci-cd.yml           ← Main pipeline (lint → build → test → deploy)
    pr-check.yml        ← Pull request validation checks
    security-audit.yml  ← Weekly automated security audit

netlify.toml            ← Netlify deployment config (with security headers)
vercel.json             ← Vercel deployment config (with security headers)
.htmlhintrc             ← HTML linting rules
```

---

## 🚀 Activation Steps

### Step 1 – Push to GitHub
Initialize a Git repository and push to GitHub:

```bash
git init
git add .
git commit -m "feat: initial commit with CI/CD pipeline"
git remote add origin https://github.com/YOUR_USERNAME/vaultcloud.git
git push -u origin main
```

### Step 2 – Enable GitHub Pages
1. Go to your GitHub repo → **Settings** → **Pages**
2. Set **Source** to `gh-pages` branch (it will be created automatically on first deploy)
3. Your app will be live at: `https://YOUR_USERNAME.github.io/vaultcloud/`

### Step 3 – Configure Repository Secrets (Optional)
Go to **Settings → Secrets and variables → Actions** and add:

| Secret Name | Description | Required? |
|---|---|---|
| `CUSTOM_DOMAIN` | Your custom domain (e.g. `vaultcloud.io`) | Optional |
| `SLACK_WEBHOOK_URL` | Slack webhook for failure alerts | Optional |

---

## 🔄 Pipeline Stages

```
Push to branch
     │
     ▼
┌─────────────────┐   ┌─────────────────┐
│ 🔐 Security Scan │   │ 🧹 Lint & Validate│
│  - TruffleHog   │   │  - ESLint        │
│  - Retire.js    │   │  - Stylelint     │
│  - XSS check    │   │  - HTMLHint      │
└────────┬────────┘   └────────┬────────┘
         └──────────┬──────────┘
                    ▼
         ┌─────────────────────┐
         │ 🏗️  Build & Optimize  │
         │  - JS minification  │
         │  - CSS minification │
         │  - HTML minification│
         │  - Cache busting    │
         └──────────┬──────────┘
                    ▼
         ┌─────────────────────┐
         │ 🧪 Smoke Tests       │
         │  - HTTP 200 check   │
         │  - Content checks   │
         │  - Asset loading    │
         └──────────┬──────────┘
                    ▼
       ┌────────────┴────────────┐
       ▼                         ▼
┌──────────────┐        ┌────────────────────┐
│  develop     │        │       main          │
│  branch      │        │       branch        │
│              │        │                     │
│ 🚀 Staging   │        │ 🚀 Production        │
│  Deploy      │        │  Deploy             │
│  (gh-pages   │        │  (gh-pages root)    │
│   /staging)  │        │                     │
└──────────────┘        └────────────────────┘
```

---

## 🌐 Alternative Deployment Platforms

### Deploy to Netlify
1. Connect your GitHub repo at [app.netlify.com](https://app.netlify.com)
2. Set **Publish directory** to `.` (or `dist` if using built files)
3. The `netlify.toml` config will auto-apply security headers

### Deploy to Vercel
1. Import your repo at [vercel.com](https://vercel.com)
2. Framework preset: **Other**
3. The `vercel.json` config will auto-apply routing and headers

---

## 🛡️ Security Features in Pipeline

| Feature | Tool | Trigger |
|---|---|---|
| Secret scanning | TruffleHog | Every push |
| Vulnerable library detection | Retire.js | Every push + weekly |
| XSS pattern detection | Custom grep | Every push |
| HTML structure validation | HTMLHint | Every push |
| JS code quality | ESLint | Every push |
| CSS code quality | Stylelint | Every push |
| Security headers enforcement | netlify.toml / vercel.json | At deploy |
| CSP header check | Custom script | Every push |

---

## 📊 Branch Strategy

| Branch | Pipeline Trigger | Deployment Target |
|---|---|---|
| `main` | Push / PR merge | 🟢 Production |
| `develop` | Push | 🟡 Staging |
| `feature/*` | PR only | No deploy (validation only) |
| Any tag `v*.*.*` | Push | 🟢 Production + GitHub Release |

---

## 🔔 Notifications (Optional Setup)

To enable Slack failure alerts, uncomment the Slack step in `ci-cd.yml` and add:
- `SLACK_WEBHOOK_URL` → Repository secret

---

*Generated for VaultCloud – Secure Cloud Password Manager*
