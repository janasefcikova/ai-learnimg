# AI Learning

I use this repository to learn about AI by building small projects and experimenting with different tools and workflows.

## License

My original contributions are available under the [MIT License](./LICENSE).

## AI use and review

This repository may include AI-generated code depending on the project and can contain the implementation that has not undergone a comprehensive code review.

## Projects

### Week 1 · Document Assistant

I built this for Week 1 of the MLAI Community Labs AI PM course. You can upload a PDF and ask questions about it in a browser. An n8n workflow uses an OpenAI model to answer, and the app displays supporting quotes alongside the PDF so you can check them in context. [Document Assistant project and setup](./agentic-ai-for-pms/week-1-AI-document-assistant/README.md)

![Document Assistant showing the fictional museum agreement beside a cited answer about the Heron Screen](./agentic-ai-for-pms/week-1-AI-document-assistant/assets/screenshots/Document-assistant-demo-preview.png)

![n8n workflow from Webhook through Extract from File and AI Agent to Respond to Webhook, with an OpenAI Chat Model connected](./agentic-ai-for-pms/week-1-AI-document-assistant/assets/screenshots/n8n-pipeline.png)

### Week 2 · Agentic Contract Review

In Week 2, I built a contract review app using agentic retrieval-augmented generation (RAG). An n8n workflow splits each uploaded PDF into passages and indexes them in a vector store. An intent classifier routes general questions to a conversational agent and contract-specific questions to a retrieval agent that searches for relevant clauses and cites them in its answers. [Agentic Contract Review project and setup](./agentic-ai-for-pms/week-2-agentic-contract-review/README.md)

![Contract Review showing a question about return transport and insurance alongside a greeting](./agentic-ai-for-pms/week-2-agentic-contract-review/assets/screenshots/Intent%20routing.png)
