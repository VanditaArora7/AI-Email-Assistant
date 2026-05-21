require('dotenv').config();
const { fetchUnreadEmails } = require('./emailConnector');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function testGenAI() {
    const emails = await fetchUnreadEmails();
    const email = emails[0];
    
    console.log("Subject:", email.subject);
    
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `
      You are an assistant creating a draft response for a Email message.

      Message:
      ${email.body}

      Write a polite and appropriate response to this sender. Keep it relevant to the channel and context.
      Reply directly without any introduction.
    `;

    try {
        const result = await model.generateContent(prompt);
        console.log("Draft:", result.response.text());
    } catch (e) {
        console.error("Gemini Error:", e);
    }
}

testGenAI();
