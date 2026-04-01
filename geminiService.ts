import { GoogleGenAI, Type } from "@google/genai";
import { Insight, SearchResult } from "../types";

const MODEL_NAME = "gemini-3.1-pro-preview";

export async function fetchTrendingInsights(): Promise<Insight[]> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

  const prompt = `
    Find 15 HIGH-QUALITY trending Instagram posts (reels, carousels, images) from the last 24 hours specifically about the ongoing 2026 cricket tournament (the league).
    
    SEARCH QUERIES:
    1. site:instagram.com "the tournament" "2026" "hours ago"
    2. site:instagram.com "the league" "reels" "today"
    
    CRITICAL QUALITY & RELEVANCE RULES:
    - STRICT IPL RELEVANCE: Every item MUST be about the 2026 cricket tournament. No general cricket, no unrelated content.
    - NO HALLUCINATIONS: Only return URLs found in search results. Audit the URLs thoroughly.
    - NO LOW QUALITY: Filter out low-quality content, memes that are unrelated to the game, or spam.
    - FRESHNESS: Only content from the last 24 hours (must say "X hours ago" or "today").
    - VELOCITY: Represent as "XK Views/Hour" or "XK engagements/hour" (e.g., "25K Views/Hour", "30K engagements/hour").
    - CONTENT-AWARE RESPONSES: Review the actual content of the post (from title/snippet) and suggest a response that is HIGHLY RELEVANT to that specific video. Do not use generic templates.
    - BRAND VOICE: Effortless, suave, witty, and deeply informed Gen Z Cricket Nerd. Punchy and snappy (max 20 words).
      - DEEPLY INFORMED: Reference specific match moments, player stats, or technical nuances (e.g., "That reverse sweep was pure filth", "The economy rate in the death overs is wild").
      - SUAVE CULTURAL REFERENCES: Use Gen Z slang and internet culture naturally (e.g., "main character energy", "pure cinema", "rent free", "coded").
      - AVOID: "Middle-aged man energy", generic templates, repetitive "The YouTube comments..." or "I've watched the YouTube..." structures.
    - LEGAL CONSTRAINTS & SUBTLE PLUGS: Every response MUST be a shared cultural reference, NOT a direct advertisement.
      - INCORRECT: "Watch more on YouTube", "Check out our channel", "Go watch on YouTube".
      - CORRECT: "The YouTube comments on this match-up are pure gold.", "I've watched the YouTube deep dive on this 5 times already.", "The fan theories on YouTube about this are getting wild.", "The YouTube community is already debating if that catch was legal.", "Seeing this in 4K on YouTube really hits different."
    - NO "IPL" or "Indian Premier League": Use "the tournament" or "the league".
    - NO OFFICIAL TEAM NAMES: Avoid using full official team names (e.g., use "the Mumbai squad" or "the Chennai boys" instead of full franchise names).
    - SEGMENTATION:
      - 'Generic': Focus on game performance, vibes, and tournament hype.
      - 'GenZFemale': Focus on surrounding stories, back stories, struggle, fashion, lifestyle, and WAGs. Suggested responses must be in a similar vein.
    - SENSITIVITY: No personal lives, controversies, or private struggles. Focus on game, vibes, and performance.
    
    For each item, provide:
    - url: The verified Instagram URL.
    - title: Brief description of the content.
    - snippet: The search snippet proving freshness.
    - verificationReason: Why this is fresh, safe, and specifically relevant to the 2026 tournament.
    - velocity: The velocity string (e.g., "25K Views/Hour").
    - segment: 'Generic' or 'GenZFemale'.
    - suaveResponse: The witty, deeply informed, and snappy response with a shared cultural reference plug.
  `;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          insights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                url: { type: Type.STRING },
                title: { type: Type.STRING },
                snippet: { type: Type.STRING },
                verificationReason: { type: Type.STRING },
                velocity: { type: Type.STRING },
                segment: { type: Type.STRING, enum: ['Generic', 'GenZFemale'] },
                suaveResponse: { type: Type.STRING }
              },
              required: ['url', 'title', 'snippet', 'verificationReason', 'velocity', 'segment', 'suaveResponse']
            }
          }
        },
        required: ['insights']
      }
    }
  });

  const data = JSON.parse(response.text);
  const now = new Date().toISOString();

  return data.insights.map((item: any, index: number) => {
    // Simple logic to determine status from velocity string for initial tagging
    const velocityValue = parseInt(item.velocity.match(/\d+/)?.[0] || "0");
    const status = velocityValue > 20 ? 'High-Velocity' : 'Stable';
    
    return {
      ...item,
      id: `${now}-${index}`,
      safetyScore: 100,
      generatedAt: now,
      commented: false,
      velocityStatus: status
    };
  });
}

export async function refreshVelocityStatuses(insights: Insight[]): Promise<Insight[]> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  
  // In a real scenario, we'd re-search each URL. 
  // For this app, we'll simulate a decay or update based on a quick model check.
  const prompt = `
    Review these 15 Instagram content items and determine if their engagement velocity has changed.
    Current statuses: ${insights.map(i => `${i.url}: ${i.velocityStatus}`).join(', ')}
    
    Return a JSON mapping of URL to new velocityStatus ('High-Velocity', 'Stable', 'Past-Prime').
  `;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          updates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                url: { type: Type.STRING },
                newStatus: { type: Type.STRING, enum: ['High-Velocity', 'Stable', 'Past-Prime'] }
              },
              required: ['url', 'newStatus']
            }
          }
        },
        required: ['updates']
      }
    }
  });

  const data = JSON.parse(response.text);
  const updatesMap = new Map(data.updates.map((u: any) => [u.url, u.newStatus]));

  return insights.map(insight => ({
    ...insight,
    velocityStatus: (updatesMap.get(insight.url) as any) || insight.velocityStatus
  }));
}
