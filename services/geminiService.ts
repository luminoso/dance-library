
import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL_NAME } from './constants';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.warn("API_KEY environment variable not set. Gemini features will be disabled.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY! });

export const getDanceStyleInfo = async (danceName: string): Promise<string> => {
  if (!API_KEY) {
    return Promise.resolve("Gemini API key is not configured. This feature is disabled.");
  }
  try {
    const prompt = `Provide a concise and engaging description of the ${danceName} dance style. Focus on its origin, key characteristics, and what makes it unique. Format it in Markdown.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
    });

    return response.text;
  } catch (error) {
    console.error("Error fetching dance style info from Gemini:", error);
    return "Could not retrieve information about this dance style. Please try again later.";
  }
};
