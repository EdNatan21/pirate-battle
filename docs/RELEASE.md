# Release preparation

## Distribution scope

The challenge asks for a functional public game URL and delivery of the repository with source, lockfile, assets, mocks, fixtures and tests. It permits use of the supplied art in the solution and calls for applicable sources and licenses in the delivery. The supplied text gives no terms for public source hosting or redistribution of the complete original asset package. See Sections 7 and 11 of the [official challenge brief](https://github.com/junglegaming/game-developer-challenge).

| Material | What to confirm before sharing |
| --- | --- |
| Public compiled demo | Confirm that the required public demo may serve the specific supplied images and WAVs used by the compiled game. Ask about allowed host or audience, availability period, credit wording and placement, and removal restrictions. |
| Source delivery | Confirm the evaluator's preferred delivery channel and visibility. A public game URL does not require a public Git repository. Confirm whether project source, the original specification and build inputs may go in a public repository or should be delivered privately. |
| Standalone original package | Obtain explicit permission before distributing the complete originals, including concept screenshots, raw atlases, editable vector/Flash sources, unused sound files, and the company logo. Keep these files in the local `reference/` tree. |
| Runtime asset inputs | The candidate imports selected images and WAVs from the reference package and ships copied arena PNGs. Confirm which copies and bundled files may be shared, their credit requirements, and any scope distinction between the demo and repository. [Asset inventory](ASSETS.md#provenance-and-gaps). |
| Test and profiling evidence | The evaluator source selection includes the reviewed Playwright HTML report, visual baselines and profiling data. Historical failure traces contain workstation paths and stay local. The evidence is available through the [evaluator index](evidence/README.md). |

The package supplies no separate license or attribution notice. The inventory credits the challenge as the source. It does not assign authorship or license terms. Confirm the required notice or license text with the challenge owner. The release also needs the project owner's explicit authorization to publish.

## Candidate contents

- Build and test inputs include `src/`, `public/`, the runtime inputs from `reference/`, `tests/`, `index.html`, the tool configurations and both npm manifests. A private evaluator delivery can include further reference material if authorized.
- Stage an approved source selection from the [runtime input manifest](evidence/phase-07/runtime-inputs.txt). The complete local workspace also contains the original reference package and evidence that need separate review.
- The public site receives only the approved output under `dist/`, including the Service Worker. The output contains the runtime art and audio. The source package, the full `reference/` tree, PDFs or reports, local agent configuration and workspace files stay outside the static deploy artifact.
- Exclude caches, `node_modules`, development logs, environment files, provider metadata and keys from source delivery. Git ignores these along with raw evidence archives. The release record must link the approved source revision and the artifact built from it.

## Hosting

The repository and the Vercel demo are public. The final UI release uses the existing GitHub-to-Vercel integration and production URL. [Final release evidence](evidence/final-release.md). The applicable terms for the supplied art and audio still need confirmation from the challenge owner. [Source repository](https://github.com/EdNatan21/pirate-battle) · [Public demo](https://pirate-battle-olive.vercel.app/).

| Platform | Setup and trade-off |
| --- | --- |
| **Vercel Hobby** | Recommended for a personal, non-commercial evaluation demo. The challenge recommends Vercel. Use the Vite preset at the root, `npm ci`, `npm run build`, and `dist` as the output. The production URL has managed HTTPS. [Vite setup](https://vercel.com/docs/frameworks/frontend/vite) · [Hobby eligibility](https://vercel.com/docs/plans/hobby) · [HTTPS](https://vercel.com/docs/plans). |
| **Netlify Free** | A dedicated site root and managed HTTPS also work with `dist`. Netlify supports manual static output upload after authorization when only the built artifact should be sent to the host. The Free plan has a usage limit. [Vite setup](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/) · [Manual upload](https://docs.netlify.com/deploy/create-deploys/) · [HTTPS](https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl/) · [Free plan](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/). |
| **GitHub Pages** | GitHub Free supports Pages from public repositories and can enforce HTTPS. A project site under `/<repository>/` needs a matching Vite base and a build-and-publish workflow or an approved static branch. Only consider it after resolving the visibility of source and assets. [Publishing setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https) · [Vite base](https://vite.dev/guide/static-deploy.html#github-pages). |

The app has one entry page. The arena, bundled media, API request prefix and `mockServiceWorker.js` resolve against Vite's `BASE_URL`. The worker's default scope is the directory that contains it. Keep the worker and entry page at the same base and serve the worker as JavaScript. No route rewrites, environment variables, API server, database provisioning or provider-specific files are needed for the recommended root deployment.

## Release gates

| Requirements | Remaining decision or check | Responsible party |
| --- | --- | --- |
| REQ-060 | Confirm permission and attribution for the exact art and audio served by the public build. Confirm source delivery visibility and any permitted redistribution of original files. These decisions determine which files can be shared. | The challenge owner supplies the terms. The project owner confirms the delivery scope. |
| REQ-073 | The public clone passed locked installation, typecheck, lint and build. [Checkout evidence](evidence/phase-08-4.md#clean-checkout). | The project owner authorizes submission to the evaluator. |
| REQ-059 and REQ-074 | The live HTTPS URL, worker scope, API reads and writes and recovery passed. Keep the demo available throughout evaluation. [Public release evidence](evidence/phase-08-4.md). | The project owner maintains the deployment. |
| REQ-001 | Locate dated evidence that the original estimate reached the evaluator before implementation. The estimate and assumptions are already recorded locally. | The project owner or evaluator can supply the original record. |

## Authorized release procedure

1. Confirm distribution terms, attribution, repository visibility and publication authorization. Decide which reviewed evidence artifacts to provide to the evaluator.
2. Prepare the approved source revision and check it out into a clean directory. Install with `npm ci`, then run typecheck, lint, build and Playwright. Retain the revision and the build hash with the evidence.
3. On the approved static host, publish the approved `dist/` from that revision. Keep the default base `/` for a dedicated hostname. For a project subpath, build with the exact `--base=/project-name/` value.
4. From a fresh browser context, verify a direct entry and refresh, the arena and audio assets, the worker URL and scope, ranking/history reads, a real match write and result recovery. Check the normal-flow console and keep the URL accessible for the evaluation period.
5. Write the verified URL into the README and deliver the approved revision and reviewed reports through the agreed channel.
