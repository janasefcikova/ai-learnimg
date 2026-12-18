# Week 3 · Contract Review with Chat History and Feedback

> ⚠️ **This project contains AI-generated code that has not been fully reviewed.** Use only fictional documents. See [Limitations](#limitations).

Ask a question about a contract, reload the page and open **Chat history** to read the answer again. Use **Feedback** to rate the app.

## What's new

Built for [Week 3 of the MLAI Community Labs AI PM course, Cohort 11](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-3). It extends the Week 2 app, which lost its chat on refresh and had no way to tell whether users were satisfied.

- **Saved chats and feedback, via a Supabase connector.** Questions and answers are stored in the `chat_messages` table and ratings and comments in `feedback`, so chats survive a reload and you can see how users feel. See [Lab 3.1 · Connect the app to Supabase](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-3/3.1-connectors-feedback-form).
- **A standing code-reviewer subagent.** Using the Superpowers plugin's code-review skill, [.claude/agents/code-reviewer.md](./.claude/agents/code-reviewer.md) checks the code for error handling, security risks and unneeded complexity, and you can point it at your own project any time. See [Lab 3.2 · Review the app with a Claude Code subagent](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-3/3.2-code-review-subagent).

## Screenshots

**Chat history** lists saved conversations grouped by contract.

![Chat history modal listing saved conversations grouped by contract](./assets/screenshots/chat-history-for-document.png)

Open one to re-read the questions, answers, citations and reasoning after a reload.

![A saved conversation with a question, answer, citation and reasoning](./assets/screenshots/chat-history-sample.png)

Each question and answer is a row in the Supabase `chat_messages` table.

![A chat_messages row in the Supabase Table Editor](./assets/screenshots/supabase-chat_messages.png)

## Run it

1. **Supabase:** create a project, open **SQL Editor**, paste [supabase/schema.sql](./supabase/schema.sql) and click **Run**.
2. **n8n:** import [automation/n8n-rag-workflow.json](./automation/n8n-rag-workflow.json) as in the [Week 2 setup](../week-2-agentic-contract-review/README.md#set-up).
3. **Config:** copy `app/config.example.js` to `app/config.js` and fill in your Supabase URL, publishable key and the two n8n webhook test URLs.
4. **Open** [app/index.html](./app/index.html) in your browser, then run the two n8n flows in order:
   1. **Upload:** in n8n, open **Webhook** and click **Listen for test event**. Then upload the [sample contract](./assets/Fictional_Museum_Loan_Agreement.pdf) in the app and wait for **Indexing contract…** to disappear.
   2. **Ask:** in n8n, open **Webhook1** and click **Listen for test event**. Then ask a question in the app. Restart the **Webhook1** listener before each new question.

## Limitations

AI generated the app code, and it has had only a limited review by the [code-reviewer subagent](./.claude/agents/code-reviewer.md), not a full security audit. **Use only fictional documents for this demo.**

- **No sign-in.** Anyone with the Supabase publishable key can read all saved chats, including quoted contract text, and submit feedback. The n8n webhooks also require no authentication, and all users share one document index, so another upload replaces the contract the assistant searches.
- **Give different contracts different filenames.** The app groups chats by filename without the extension. Two files named `Agreement.pdf` share one history even if their contents differ.
- **Ask self-contained questions.** The browser shows earlier messages but sends only the latest question to n8n. After a reload, upload the PDF again to ask new questions.
- **Check the source.** The workflow can miss relevant passages. Verify the cited clauses before relying on an answer.
