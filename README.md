# AI Learning

I use this repository to learn about AI by building small projects and experimenting with different tools and workflows.

## License

My original contributions are available under the [MIT License](./LICENSE). The Week 1 project builds on course materials released under [CC0 1.0 Universal](https://github.com/initmahesh/MLAI-community-labs/blob/main/LICENSE).

## AI use and review

This repository includes AI-generated code. I briefly reviewed the Week 1 prototype, focusing on how the workflow behaves and whether its answers are supported by the document. The implementation has not undergone a comprehensive code review.

## Projects

### Document Assistant

I built this for Week 1 of the MLAI Community Labs AI PM course. You can upload a PDF and ask questions about it in a browser. An n8n workflow uses an OpenAI model to answer, and the app displays supporting quotes alongside the PDF so you can check them in context. [Document Assistant project and setup](./agentic-ai-for-pms/week-1-AI-document-assistant/README.md)

![Document Assistant showing the fictional museum agreement beside a cited answer about the Heron Screen](./agentic-ai-for-pms/week-1-AI-document-assistant/assets/screenshots/Document-assistant-demo-preview.png)

![n8n workflow from Webhook through Extract from File and AI Agent to Respond to Webhook, with an OpenAI Chat Model connected](./agentic-ai-for-pms/week-1-AI-document-assistant/assets/screenshots/n8n-pipeline.png)
