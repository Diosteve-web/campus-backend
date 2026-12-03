import OpenAI from "openai";
import { ApiError } from "../utils/ApiError.js";

let openai;

const getOpenAI = () => {
  if (!process.env.OPENAI_API_KEY) {
    throw new ApiError(503, "AI services require OPENAI_API_KEY.");
  }

  openai ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return openai;
};

export const parseSearchQuery = async (userQuery) => {
  const client = getOpenAI();
  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Parse search query into JSON filters. Fields: keywords, category, dateFrom, dateTo, isUpcoming. Today: ${new Date().toISOString()}`,
        },
        { role: "user", content: userQuery },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    return JSON.parse(completion.choices[0].message.content);
  } catch (error) {
    throw new ApiError(500, "Failed to parse search query.");
  }
};

export const generateEventDescription = async ({ title, notes, category, venueName }) => {
  const client = getOpenAI();
  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: "Write polished event descriptions. 2-3 sentences. No emojis. Return only description." },
        { role: "user", content: `Title: ${title}\nCategory: ${category}\nVenue: ${venueName}\nNotes: ${notes}` },
      ],
      temperature: 0.7,
      max_tokens: 200,
    });

    return completion.choices[0].message.content.trim();
  } catch (error) {
    throw new ApiError(500, "Failed to generate description.");
  }
};