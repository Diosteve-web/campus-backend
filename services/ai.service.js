import OpenAI from "openai";
import { ApiError } from "../utils/ApiError.js";

let openai;

const getOpenAI = () => {
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENAI_AI;
  if (!apiKey) {
    throw new ApiError(503, "AI services require OPENAI_API_KEY.");
  }

  openai ??= new OpenAI({ apiKey });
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

export const answerCampusQuestion = async ({ query, context }) => {
  const client = getOpenAI();
  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are the CampusOAU dashboard assistant. Answer from the supplied live database context only. " +
            "Do not invent counts, events, people, activity, or capabilities. If the context does not contain the answer, " +
            "say what data is unavailable. Organizers only receive their own event context. Keep answers concise.",
        },
        {
          role: "user",
          content: `Question: ${query}\n\nLive dashboard context:\n${JSON.stringify(context)}`,
        },
      ],
      temperature: 0.2,
      max_tokens: 450,
    });

    const answer = completion.choices[0]?.message?.content?.trim();
    if (!answer) throw new ApiError(502, "Campus AI returned an empty answer.");
    return answer;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "Campus AI could not answer right now.");
  }
};