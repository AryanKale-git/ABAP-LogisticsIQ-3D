# ABAP LogisticsIQ 3D extension

Portfolio: https://github.com/AryanKale-git. Original upstream: https://github.com/Arjuna797/loadlens-3d. Original MIT license retained.

## Local setup
Use Node 22.22.2 or newer compatible LTS, npm and Git. Run `npm install` first (the supplied original lockfile needs updating for the added packages). Commit the updated lockfile. Then `npm run abap:build`, `npm run test:abap`, `npm test`, `npm run build`. In terminal one run `npm run abap:serve`; in terminal two run `npm run dev`. Open ABAP Studio from the navigation. The original app can run without the API.

## Deployment
Import your repository into Vercel, choose Vite, Node 22 or compatible newer LTS, install command `npm install`, build command `npm run build:vercel`, output `dist`. Build requires network access to open-abap-core. Test `/abap-studio` and execute each rule before sharing. GitHub Pages remains static and cannot execute this server API.

## Architecture
React sends validated inputs to a Node API; the API imports generated ABAP modules and invokes the selected class method. No JS fallback or fake results. The existing TypeScript simulation remains authoritative and untouched; the new studio is independent. Integer cents, kilograms, units and tenths of degrees are used. This is a transpiled subset, not SAP S/4HANA or BTP.

## Verification limitations
Archive extraction and static checks completed. npm registry DNS unavailable in build environment, so dependency resolution, compilation, tests and Vercel deployment must be verified locally. Original lockfile retained intentionally; run npm install before npm ci.
