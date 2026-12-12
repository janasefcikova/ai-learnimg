# Week 2 · Agentic Contract Review

Upload a contract PDF once and ask several questions about it. The app shows the contract beside the chat so you can check each answer against the cited clauses. In the example below, **A** asks about the return trip and insurance. **B** is a greeting that the assistant can answer without searching the contract.

![Contract Review with the museum agreement on the left and two highlighted exchanges on the right, a cited contract answer (A) and a greeting (B)](./assets/screenshots/Intent%20routing.png)

## About the lab

This is my implementation of [Week 2 of the MLAI Community Labs AI PM course, Cohort 11](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-2). It combines the [agentic RAG workflow in n8n](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-2/2.2-n8n-agenticRAG) with the [web app lab](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-2/2.4-agenticRAG-web-app).

Week 2 uses retrieval-augmented generation (RAG). One webhook indexes the PDF when you upload it. A second webhook receives each new message and routes it to the appropriate agent.

## Benefits

- **Ask questions about longer documents.** In [Week 1](../week-1-AI-document-assistant/README.md#limitations), the full document text must fit in the model’s context window (its working memory). Week 2 retrieves relevant passages for each question, so you can ask about a specific clause even when the whole contract is too long to fit.
- **Upload the PDF once.** Week 1 uploads and processes the PDF with every question. Week 2 reuses the index, so the browser sends only the new question.

## Set up

1. Download or clone this repository. In [n8n](https://n8n.io/) Cloud, create a workflow and use **⋯ → Import from File** to load [n8n-rag-workflow.json](./automation/n8n-rag-workflow.json). Both webhooks are in this file.
2. Check that **OpenAI Chat Model**, **Embeddings OpenAI** and **Embeddings OpenAI1** have access to n8n Gateway credits or your OpenAI credentials. The workflow uses `gpt-4o-mini` for chat. Use the same embedding model for both embedding nodes so searches match the index. Save the workflow.
3. Copy [app/config.example.js](./app/config.example.js) to `app/config.js`. Open each trigger in n8n, select **Test URL** and replace the corresponding placeholder with the full URL, including its path.

   | n8n trigger | Setting in `app/config.js` | What the browser sends |
   | --- | --- | --- |
   | **Webhook** → Simple Vector Store | `window.INGESTION_WEBHOOK_URL` | PDF in the `data` field |
   | **Webhook1** → Intent Router | `window.CHAT_WEBHOOK_URL` | Question in the `message` field |

   ![The n8n Webhook node with Test URL selected and the Listen for test event button above it](./assets/screenshots/webhook-url.png)

Git ignores `app/config.js`, but anyone who opens the app can see the URLs. Keep model credentials in n8n.

## Run the demo

1. Open [app/index.html](./app/index.html) locally in your browser.
2. In n8n, open **Webhook** and click **Listen for test event**. In the app, drop in the [Fictional Museum Loan Agreement](./assets/Fictional_Museum_Loan_Agreement.pdf) or select it with **Browse files**. Wait for **Indexing contract…** to disappear and the chat input to become available.
3. In n8n, open **Webhook1** and click **Listen for test event**. Return to the app, type a question and click **Send**. Start the **Webhook1** listener again before each new question.

If you get an HTTP 404, restart the listener for the action you tried. For a failed upload, click **Replace PDF** and select the file again. See the [n8n Webhook guide](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/) for how test and production URLs work.

| Try asking | What to check |
| --- | --- |
| Hi! | A short greeting with no contract citations. |
| What is the maximum light level for the Heron Screen? | Clause 6 specifies **50 lux or less**. |
| The courier collects the crates on 18 September and the Lender signs the return report on 20 September. Who pays for the trip, who signs the report and when does insurance end? | The Borrower pays and both parties sign (clause 3). Coverage ends on **20 September**, when the Lender signs (clause 4). |
| Which company issued the insurance policy? | The agreement names no insurer. The assistant should say it lacks enough information. |

The answer in **A** gives the rule for when insurance ends but leaves out the date. It also mentions both signers only in the explanation. When a question has several parts, check each one against the PDF.

## Inside the n8n workflow

### Index the PDF

The **Default Data Loader** reads the PDF page by page. The **Recursive Character Text Splitter** divides the text into overlapping passages. **Embeddings OpenAI** converts each passage into a numerical representation that the **Simple Vector Store** can search by meaning.

![Upload workflow from Webhook to Simple Vector Store with the PDF loader, text splitter and embeddings connected](./assets/screenshots/RAG%20Ingestion.png)

### A · Answer a contract question

The **Intent Router** sends contract questions to the **Query Rewriter**. **AI Agent1** searches **Simple Vector Store1** with the rewritten question. Its instructions allow up to four searches if the first results are insufficient. The app displays the answer, citations and a brief explanation of how the evidence supports it.

![The highlighted contract route runs through the query rewriter and retrieval agent to Respond to Webhook1](./assets/screenshots/Contract%20related%20question.png)

### B · Answer a general question

The **Intent Router** sends greetings and questions about the assistant’s capabilities to the **Direct Response Agent**. This agent has no access to the contract and replies without citations.

![The highlighted general route runs through the Direct Response Agent to Respond to Webhook2](./assets/screenshots/General%20question.png)

## Limitations

- **Use one fictional contract at a time.** The upload and search nodes share the same index key, `vector_store_key`. Each upload clears that index, so another upload can change which contract the assistant searches even while your original PDF is still on screen. The [n8n Simple Vector Store](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.vectorstoreinmemory/) also loses its contents when n8n restarts.
- **Ask self-contained questions.** The browser shows the conversation but sends only the latest message. A follow-up like “When does it end?” can be ambiguous.
- **Check the source.** The workflow can miss relevant passages or route a question incorrectly. Use a PDF with selectable text and verify the cited clauses before relying on an answer.
