# Week 2 · Agentic Contract Review · Design Update

I cloned the [Week 2 Agentic Contract Review project](../week-2-agentic-contract-review/README.md) and applied the `/design-system` skill defined in [Part 4 of the MLAI Community Labs web app lab](https://github.com/initmahesh/MLAI-community-labs/tree/746f02a2839cf9166caac4fa0b0b1d876e2c4c13/Cohort-Labs/cohort-11/week-2/2.4-agenticRAG-web-app#part-4-teach-claude-your-design-system--as-a-skill).

The updated interface uses a deep blue header, blue buttons and orange accents for citations. The app logic and n8n workflow are unchanged.

![Redesigned Contract Review app with a PDF upload area on the left and a chat panel on the right](./assets/screenshots/contract-review-app-with-new-design.png)

## Security note

AI generated the app code, and I have not reviewed it. **Use only fictional documents for this demo.** The n8n webhooks require no authentication, and all users share one document index. Anyone with the webhook URLs can query the current contract or replace it with another upload.

## Set up and run the demo

Follow the instructions in `week-2-agentic-contract-review` to [set up the app](../week-2-agentic-contract-review/README.md#set-up) or [run the demo](../week-2-agentic-contract-review/README.md#run-the-demo). For the updated design, use this folder’s [configuration template](./app/config.example.js) and [app/index.html](./app/index.html).
