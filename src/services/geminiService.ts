import { GoogleGenAI, Type } from "@google/genai";
import { Worker, Message } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateServiceKeywords(description: string): Promise<string[]> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: `Extract at least 10 relevant keywords for a service provider based on this description: "${description}". The keywords should be single words or short phrases that customers might use to search for this service. Return only the keywords as a JSON array of strings.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const text = response.text || "[]";
    const keywords = JSON.parse(text);
    return Array.isArray(keywords) ? keywords : [];
  } catch (error) {
    console.error("Error generating keywords:", error);
    return [];
  }
}

export async function clarifyServiceRequest(userInput: string, availableSkills: string[]): Promise<{ isAmbiguous: boolean, options?: string[], matchedSkill?: string }> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: `The user said: "${userInput}". 
      Available professional skill categories in our database: ${availableSkills.join(", ")}.
      
      Task:
      1. Map the user's problem description to the most relevant professional category from the list.
         - E.g., "my tv stopped working" -> "electrician"
         - E.g., "leak in the kitchen" -> "plumber"
         - E.g., "broken chair leg" -> "carpenter"
      2. If the user's request is completely unrelated to professional home services (e.g., "where can I get snacks", "tell me a joke", "weather today"), set isAmbiguous=false and matchedSkill=undefined.
      3. If it's a broad category that has multiple specific subtypes in our list (e.g., they say "cleaner" and we have "home cleaner" and "laundry services"), mark as isAmbiguous=true and list those as options.
      4. If you are reasonably sure about a match based on the item or problem described, even if they didn't name the pro, return that matchedSkill.
      5. If it truly doesn't match anything locally relevant, set isAmbiguous to false and matchedSkill to undefined.
      
      Return JSON with fields: 
      - isAmbiguous (boolean)
      - options (array of strings, if multiple possible matches)
      - matchedSkill (string, the most likely category from the provided list)`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isAmbiguous: { type: Type.BOOLEAN },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            matchedSkill: { type: Type.STRING }
          },
          required: ["isAmbiguous"]
        }
      }
    });

    const text = response.text || "{}";
    return JSON.parse(text);
  } catch (error) {
    console.error("Error clarifying request:", error);
    return { isAmbiguous: false };
  }
}

export async function analyzeRating(worker: Worker, history: {role: 'user' | 'model', text: string}[]): Promise<{ text: string, score?: number, summary?: string }> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: `You are helping a user rate a worker named ${worker.name} (${worker.skill}).
      Your goal is to ask questions to understand:
      1. Quality of work
      2. Punctuality
      3. Communication
      4. Pricing fairness
      
      If you have enough info, include a block like [ANALYSIS: score(1-5), summary_notes] at the end of your response.
      Current history: ${JSON.stringify(history)}`
    });

    const text = response.text || "";
    const match = text.match(/\[ANALYSIS: (\d), (.*?)\]/);
    
    if (match) {
      return {
        text: text.replace(/\[ANALYSIS:.*\]/, "").trim(),
        score: parseInt(match[1]),
        summary: match[2]
      };
    }
    
    return { text };
  } catch (error) {
    console.error("Error analyzing rating:", error);
    return { text: "I'm having some trouble connecting to my brain right now. Can we try again?" };
  }
}

export async function generateChatTitle(firstMessage: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: `Generate a very short (2-4 words), catchy title for a chat session starting with this message: "${firstMessage}". Return only the title text, no quotes or punctuation. Example message: "I need a plumber for my sink", Example title: "Plumbing Assistance".`
    });

    return (response.text || "").trim().replace(/["']/g, '') || "New Conversation";
  } catch (error) {
    console.error("Error generating title:", error);
    return "New Conversation";
  }
}

export interface AnalysisResult {
  intent: 'SERVICE_REQUEST' | 'GREETING' | 'GENERAL_QUERY' | 'CLARIFICATION' | 'OTHER';
  serviceType?: string;
  matchedSkill?: string;
  isAmbiguous: boolean;
  options?: string[];
  searchKeywords: string[];
  explanation?: string;
}

export async function analyzeIntentAndService(userInput: string, availableSkills?: string[], chatHistory: Message[] = []): Promise<AnalysisResult> {
  try {
    const historyText = chatHistory
      .slice(-5) // Last 5 messages for context
      .map(m => `${m.sender.toUpperCase()}: ${m.text}`)
      .join('\n');

    const prompt = `
      ${historyText ? `Recent Chat History:\n${historyText}\n` : ''}
      User's NEW message: "${userInput}"
      
      ${availableSkills ? `Available categories in database: ${availableSkills.join(", ")}` : ''}
      
      Task:
      Analyze the user's NEW message. If the user is saying "Yes", "Okay", or confirming a previous suggestion made by the AI in the history, resolve the intent as SERVICE_REQUEST and set matchedSkill to the suggested profession from history.
      
      Intent Categories:
      - SERVICE_REQUEST: User is looking for a professional or confirming a suggested one.
      - GREETING: User is saying hello.
      - GENERAL_QUERY: User is asking for information.
      - CLARIFICATION: User is providing more info.
      - OTHER: Anything else.
      
      Matching Rules:
      1. For SERVICE_REQUEST, identify the "matchedSkill" (the general professional category).
      2. If "Available professional categories" are provided, try to map the request to one of them if it's a good thematic match. If it's not a match, still provide the best "matchedSkill" you can think of.
      3. Generate 3-5 "searchKeywords" that describe the profession or the task.
      4. Generate up to 3 "options" which are related skills from the "Available professional categories" list that might be helpful if the exact match is unavailable.
      
      Return JSON with fields:
      - intent (string)
      - serviceType (string, user's phrasing)
      - matchedSkill (string, standardized name)
      - isAmbiguous (boolean)
      - options (array of strings if ambiguous or related)
      - searchKeywords (array of strings)
      - explanation (string)`;

    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: { type: Type.STRING },
            serviceType: { type: Type.STRING },
            matchedSkill: { type: Type.STRING },
            isAmbiguous: { type: Type.BOOLEAN },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            searchKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            explanation: { type: Type.STRING }
          },
          required: ["intent", "isAmbiguous", "searchKeywords"]
        }
      }
    });

    const text = response.text || "{}";
    return JSON.parse(text);
  } catch (error) {
    console.error("Error analyzing intent and service:", error);
    return { intent: 'OTHER', isAmbiguous: false, searchKeywords: [] };
  }
}

export async function suggestSkillTitle(description: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: `Based on this professional description: "${description}", what is the single best professional title (1-3 words) for this person? Return only the title text, no quotes or explanation.`
    });

    return (response.text || "").trim().replace(/["']/g, '') || "Professional";
  } catch (error) {
    console.error("Error suggesting skill title:", error);
    return "Professional";
  }
}
