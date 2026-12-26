# Landing: how outside additions reach the site

`.github/workflows/landing.yml` does it. The rules other tools follow are in `/AGENTS.md`.

- **Switch it off:** GitHub, Settings, Secrets and variables, Actions, Variables: set `AUTO_LAND` to `off`. Any other value is on.
- **The key:** `VERCEL_TOKEN`, a secret of the `production` environment, which only `grammar-cups-editing` can use. The Cloudflare key is read from the Vercel project.
- **What may land by itself:** the list `OPEN` in `scripts/land/gate.mjs`. A change to the gate or the workflow always waits.
- **Undo a landing:** in Vercel, promote the deployment before it. Then `git revert -m 1 <the "Land …" commit>` and push, or the next deploy brings it back.
