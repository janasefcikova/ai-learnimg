# Week 1 · Document Assistant

Upload a document PDF and ask a question in plain English. The app displays the document beside the conversation so you can check an answer against the quoted passage. If the document leaves something unspecified, the assistant is prompted to say so.

![Document Assistant showing the fictional museum agreement beside a cited answer about the Heron Screen](./assets/screenshots/Document-assistant-demo-preview.png)

## About the lab

This is my implementation of **Build Your First AI Agent** with some adaptations, Week 1 of the MLAI Community Labs AI PM course, Cohort 11. The week takes a PDF question-answering agent from an n8n workflow to a browser prototype, connects the two through a webhook, and walks through publishing the project to GitHub. [Original Week 1 course materials](https://github.com/initmahesh/MLAI-community-labs/tree/main/Cohort-Labs/cohort-11/week-1)

When you click **Send**, the browser posts the PDF and your question to n8n Cloud. **Extract from File** reads the PDF text, the **AI Agent** uses the connected **OpenAI Chat Model** to answer, and **Respond to Webhook** sends the result back to the page. For a supported answer, the chat displays a quotation and a short explanation of how it supports the answer.

![n8n workflow from Webhook through Extract from File and AI Agent to Respond to Webhook, with an OpenAI Chat Model connected](./assets/screenshots/n8n-pipeline.png)

## Set up

1. Download or clone this repository.
2. In [n8n](https://n8n.io/) Cloud, create a new workflow. Open the **⋯** menu, select **Import from File**, and choose [n8n-document-assistant.json](./automation/n8n-document-assistant.json).
3. Open the **OpenAI Chat Model** node attached to the agent. Select desired model, by default it is intentionally set to **gpt-4o-mini** for this prototype
4. Choose your n8n Cloud credits as the payment option (**Use Gateway credits** on supported accounts). Each model call uses credits. For the detailed setup, see [course Lab 1.1 · Build your first AI agent in n8n](https://github.com/initmahesh/MLAI-community-labs/blob/main/Cohort-Labs/cohort-11/week-1/1.1-n8n-agent/README.md).
5. Save the workflow. Open the **Webhook** node, select **Test URL**, and copy the full webhook URL.

   ![The n8n Webhook node with Test URL selected and Listen for test event visible](./assets/screenshots/webhook-url.png)

6. Copy [app/config.example.js](./app/config.example.js) to `app/config.js`. Paste your copied Test URL between the quotes and save. The page loads `config.js` automatically. Git ignores the file, and the URL is visible in the browser.

## Run the demo

1. On your computer, double-click [app/index.html](./app/index.html) to open the app in your browser.
2. Use the PDF picker to select the included [Fictional Museum Loan Agreement](./assets/Fictional_Museum_Loan_Agreement.pdf). 
3. Type a question in the app. In n8n, open the **Webhook** node and click **Listen for test event**. Once n8n is waiting, return to the app and click **Send**.
4. Before sending each subsequent question, click **Listen for test event** again. If the listener times out, start it again and resend the question.

For an always-on demo, publish the workflow in n8n, copy the **Production URL** from the **Webhook** node into `app/config.js`, and reload the page. [n8n Webhook documentation](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/#whats-the-difference-between-the-test-and-production-webhook-urls)

| Ask | What to check |
| --- | --- |
| What is the maximum light level for displaying the Heron Screen? | The answer should say **50 lux or less** and quote the display requirement in clause 6. |
| Which insurance company issued the policy? | The agreement gives insured values but leaves the insurer unnamed. The assistant should report that the information is missing. |

## Limitations

- **The PDF is uploaded with every question.** You can leave the same file selected in the browser, but each click on **Send** sends it to n8n again. The workflow extracts and processes the text each time.
- **Long documents can exceed the model’s working memory.** The model’s context window must hold the full PDF text, your question, the instructions and the answer. Even if the upload succeeds, a long document can exceed that limit because Week 1 sends the entire text to the model for every question.
- **Answer quality depends on the extracted text.** Check quotations against the PDF. An image-only scan may need OCR before this workflow can read it.

This learning prototype includes AI-generated code that has not undergone a full manual review.

Next up in [Week 2 · Agentic Contract Review](../week-2-agentic-contract-review/README.md), the assistant indexes the PDF once and searches it when a question calls for evidence.
