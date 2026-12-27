import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Nutrition scanning is not configured yet." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const image = formData.get("image");

    if (!(image instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a nutrition label image." },
        { status: 400 }
      );
    }

    if (!image.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Please upload a valid image." },
        { status: 400 }
      );
    }

    if (image.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Image must be smaller than 10 MB." },
        { status: 400 }
      );
    }

    const bytes = await image.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");
    const dataUrl = `data:${image.type};base64,${base64}`;

    const openai = new OpenAI({ apiKey });

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Read this food nutrition label. Return JSON with:
              food_name (string),
              calories (number),
              protein (number),
              carbs (number),
              fat (number).
              Use values for one serving. If serving information is unclear,
              use the values shown on the label and explain this in a
              "note" field. Do not guess unreadable values; use 0.
              Return only valid JSON.`
            },
            {
              type: "image_url",
              image_url: { url: dataUrl }
            }
          ]
        }
      ],
      max_tokens: 300
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new Error("The label could not be read.");
    }

    return NextResponse.json(JSON.parse(content));
  } catch (error) {
    console.error("Nutrition label scan error:", error);

    return NextResponse.json(
      { error: "Could not read the label. Please try another photo." },
      { status: 500 }
    );
  }
}
