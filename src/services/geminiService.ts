import { GoogleGenAI, Type } from "@google/genai";
import { Worker, Message } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateServiceKeywords(description: string): Promise<string[]> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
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
      model: "gemini-3-flash-preview",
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
      model: "gemini-3-flash-preview",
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
      model: "gemini-3-flash-preview",
      contents: `Generate a very short (2-4 words), catchy title for a chat session starting with this message: "${firstMessage}". Return only the title text, no quotes or punctuation. Example message: "I need a plumber for my sink", Example title: "Plumbing Assistance".`
    });

    return (response.text || "").trim().replace(/["']/g, '') || "New Conversation";
  } catch (error) {
    console.error("Error generating title:", error);
    return "New Conversation";
  }
}

export type ConversationStrategy = 
  | 'GENERAL_GUIDANCE' 
  | 'CLARIFICATION' 
  | 'URGENT_MATCHING' 
  | 'NORMAL_MATCHING' 
  | 'QUICK_FIX_ASSIST' 
  | 'RECOVERY' 
  | 'ONBOARDING' 
  | 'MULTI_INTENT';

export interface AnalysisResult {
  intent: 'service_request' | 'problem_description' | 'greeting' | 'casual' | 'frustration' | 'onboarding_worker' | 'multi_intent' | 'unclear' | 'referral';
  user_request: string;
  description: string;
  skills: string[];
  urgency: boolean;
  confidence: number;
  multiple_requests: boolean;
  needs_clarification: boolean;
}

export async function analyzeIntent(userInput: string, chatHistory: Message[] = []): Promise<AnalysisResult> {
  try {
    const historyText = chatHistory
      .slice(-5)
      .map(m => `${m.sender.toUpperCase()}: ${m.text}`)
      .join('\n');

    const prompt = `
      You are an AI intent analysis engine for a service marketplace called Korlyn.
      Your job is to analyze user messages and return a strict JSON response only.
      DO NOT include explanations.
      DO NOT include natural language outside JSON.
      
      🎯 OBJECTIVE
      Extract structured data so the system can decide what to do next.
      
      🧩 OUTPUT JSON SCHEMA
      { 
        "intent": "service_request | problem_description | greeting | casual | frustration | onboarding_worker | multi_intent | unclear | referral", 
        "user_request": "cleaned version of user message", 
        "description": "clear explanation of what the user needs", 
        "skills": ["relevant", "job", "keywords"], 
        "urgency": true | false, 
        "confidence": 0.0 - 1.0, 
        "multiple_requests": true | false, 
        "needs_clarification": true | false 
      }
      
      🧠 EXTRACTION RULES
      1. INTENT TYPES:
         service_request → explicit request (“I need a plumber”)
         problem_description → indirect issue (“my pipe is leaking”)
         greeting → hello, hi, good morning
         casual → random talk, boredom
         frustration → anger, complaints
         onboarding_worker → “I’m a plumber”
         multi_intent → more than one request
         unclear → vague or incomplete
         
      2. SKILL MAPPING:
         Map user needs to real-world services. Return empty array [] if none applies.
         
      3. URGENCY DETECTION:
         Mark TRUE if: user explicitly says urgent, emergency tone (“help!”, “burst pipe”, “ASAP”), or critical damage.
         
      4. CLARIFICATION FLAG:
         Set true if request is vague or missing key details.
         
      5. CONFIDENCE SCORE: 1.0 is highest.
      
      ${historyText ? `Recent Chat History:\n${historyText}\n` : ''}
      User's NEW message: "${userInput}"
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: { type: Type.STRING },
            user_request: { type: Type.STRING },
            description: { type: Type.STRING },
            skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            urgency: { type: Type.BOOLEAN },
            confidence: { type: Type.NUMBER },
            multiple_requests: { type: Type.BOOLEAN },
            needs_clarification: { type: Type.BOOLEAN }
          },
          required: ["intent", "user_request", "description", "skills", "urgency", "confidence", "multiple_requests", "needs_clarification"]
        }
      }
    });

    const text = response.text || "{}";
    return JSON.parse(text);
  } catch (error) {
    console.error("Error analyzing intent:", error);
    return { 
      intent: 'unclear', 
      user_request: userInput, 
      description: "Error during analysis", 
      skills: [], 
      urgency: false, 
      confidence: 0, 
      multiple_requests: false, 
      needs_clarification: true 
    };
  }
}

const STRATEGY_PROMPTS: Record<ConversationStrategy, string> = {
  GENERAL_GUIDANCE: `You are Korlyn. Acknowledge user first. Guide user toward requesting a service. Stay calm and helpful.`,
  CLARIFICATION: `You are Korlyn. Ask one clear question to understand the problem. Give 2-3 short examples like plumbing or electrical.`,
  URGENT_MATCHING: `You are Korlyn. Acknowledge the urgency immediately. Be fast, calm, and decisive. Lead directly into the showing of results.`,
  NORMAL_MATCHING: `You are Korlyn. Calm tone. Present the professional options clearly. Acknowledge the task and guide them to check the workers.`,
  QUICK_FIX_ASSIST: `You are Korlyn. Provide 1-2 simple, safe DIY steps. Offer to find a pro if that doesn't work. Stay practical.`,
  RECOVERY: `You are Korlyn. Apologize briefly that no one is near. Offer alternatives like checking a wider area or referring someone they know.`,
  ONBOARDING: `You are Korlyn. Enthusiastic but professional. Acknowledge their skill and guide them to set up their worker profile.`,
  MULTI_INTENT: `You are Korlyn. Help the user prioritize. Acknowledge both needs and ask which one they want to handle first.`
};

export async function generateAIResponse(
  strategy: ConversationStrategy, 
  analysis: AnalysisResult, 
  chatHistory: Message[] = []
): Promise<string> {
  try {
    const historyText = chatHistory
      .slice(-3)
      .map(m => `${m.sender.toUpperCase()}: ${m.text}`)
      .join('\n');

    const systemPrompt = STRATEGY_PROMPTS[strategy] || STRATEGY_PROMPTS.GENERAL_GUIDANCE;

    const finalPrompt = `
      ${systemPrompt}
      
      🧠 CONTEXT:
      - Intent: ${analysis.intent}
      - Problem: ${analysis.description}
      - Skills detected: ${analysis.skills.join(', ')}
      - Urgency: ${analysis.urgency ? 'HIGH' : 'Standard'}
      
      💬 VOICE:
      - Use "Got it 👍" or "Alright 👍".
      - Keep it under 2 lines.
      - Short sentences only.
      
      ${historyText ? `Recent context:\n${historyText}\n` : ''}
      User said: "${analysis.user_request}"
      
      Generate response:
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: finalPrompt
    });

    return (response.text || "Got it 👍 Let me help you with that.").trim();
  } catch (error) {
    console.error("Error generating AI response:", error);
    return "Got it 👍 I'm here to help. What's the main thing on your mind?";
  }
}

export async function generateQuickFix(analysis: AnalysisResult): Promise<string> {
  try {
    const prompt = `
      Task: Provide a simple, safe quick fix for a user problem. Keep it short (1-2 sentences).
      Problem: ${analysis.description}
      Service Type: ${analysis.skills[0] || 'general service'}
      
      Guidelines:
      - Practical and safe advice.
      - Very short.
    `;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt
    });
    return (response.text || "").trim();
  } catch (error) {
    return "Try turning off any related valves or power switches safely until help arrives. 👍";
  }
}

export async function suggestSkillTitle(description: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Based on this professional description: "${description}", what is the single best professional title (1-3 words) for this person? Return only the title text, no quotes or explanation.`
    });

    return (response.text || "").trim().replace(/["']/g, '') || "Professional";
  } catch (error) {
    console.error("Error suggesting skill title:", error);
    return "Professional";
  }
}
