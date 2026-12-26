import { NextResponse } from "next/server";

type CareTask = {
  title: string;
  status: "completed" | "pending" | "needs_review";
  detail: string;
  source: string;
};

type Analysis = {
  summary: string;
  tasks: CareTask[];
  followUp: string[];
  language: string;
  mode: "ai" | "demo";
  note: string;
};

const SYSTEM_PROMPT = `You are a careful care-coordination message assistant. Analyze caregiver updates for organization only; do not diagnose, recommend treatment, or make medical judgments.
Return ONLY valid JSON with this shape:
{
  "summary": "A concise, neutral summary of the messages.",
  "tasks": [
    {
      "title": "Short task or update",
      "status": "completed | pending | needs_review",
      "detail": "What the message actually says, without adding assumptions.",
      "source": "A short exact phrase from the message"
    }
  ],
  "followUp": ["A practical clarification or coordination follow-up"],
  "language": "Detected language or languages"
}
Rules:
- Only mark something completed when the message explicitly says it was completed.
- Use pending for an explicitly planned or unfinished task.
- Use needs_review for unclear, conflicting, or potentially important updates that a family member should review. Never infer an emergency or diagnose.
- Do not infer that medication was taken from a vague statement. Preserve uncertainty.
- If a message mentions a serious or urgent concern, clearly say a person should review it promptly and follow their established care/emergency plan; do not attempt triage.
- Keep wording factual, calm, and concise.
- If there are no actionable tasks, return an empty tasks array.`;

function demoAnalysis(message: string): Omit<Analysis, "mode" | "note"> {
  const lines = message.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const tasks: CareTask[] = [];
  const followUp: string[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    const completed = /\b(done|completed|finished|picked up|delivered|confirmed|visited|called|checked in|was there)\b/.test(lower);
    const pending = /\b(will |going to |plan to |need to |remind|tomorrow|later|waiting for|hasn't|have not|not yet|scheduled)\b/.test(lower);
    const review = /\b(confused|not sure|unclear|missed|didn't|did not|pain|fell|fall|dizzy|worse|concern|problem|refused|unreachable|no answer)\b/.test(lower);

    if (review) {
      tasks.push({ title: "Review this update", status: "needs_review", detail: line, source: line });
      followUp.push("A family member should review this update and decide whether follow-up is needed.");
    } else if (completed) {
      tasks.push({ title: "Reported as completed", status: "completed", detail: line, source: line });
    } else if (pending) {
      tasks.push({ title: "Follow up on planned task", status: "pending", detail: line, source: line });
    }
  }

  if (tasks.length === 0) {
    followUp.push("No clear tasks were detected. Review the original message to confirm nothing was missed.");
  }

  return {
    summary: lines.length > 0
      ? lines.slice(0, 3).join(" ")
      : "No message content was provided.",
    tasks,
    followUp: [...new Set(followUp)],
    language: "Not automatically detected in demo mode"
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
      return NextResponse.json({ error: "Add a caregiver message before analyzing." }, { status: 400 });
    }
    if (message.length > 12000) {
      return NextResponse.json({ error: "Please keep each analysis under 12,000 characters." }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      const result = demoAnalysis(message);
      return NextResponse.json({
        ...result,
        mode: "demo",
        note: "Demo analysis is running locally. Add OPENAI_API_KEY to enable AI-powered analysis."
      } satisfies Analysis);
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: message }
        ]
      })
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("AI provider error:", details);
      return NextResponse.json({ error: "The AI service could not complete the analysis. Check the server configuration and try again." }, { status: 502 });
    }

    const payload = await response.json();
    const raw = payload.choices?.[0]?.message?.content;
    if (typeof raw !== "string") {
      return NextResponse.json({ error: "The AI service returned an empty response. Please try again." }, { status: 502 });
    }

    const parsed = JSON.parse(raw);
    const validStatuses = new Set(["completed", "pending", "needs_review"]);
    const tasks: CareTask[] = Array.isArray(parsed.tasks)
      ? parsed.tasks.slice(0, 30).map((task: Record<string, unknown>) => ({
          title: String(task.title || "Care update").slice(0, 120),
          status: validStatuses.has(String(task.status)) ? task.status as CareTask["status"] : "needs_review",
          detail: String(task.detail || "").slice(0, 1000),
          source: String(task.source || "").slice(0, 300)
        }))
      : [];

    const result: Analysis = {
      summary: String(parsed.summary || "Review the original messages for context.").slice(0, 1200),
      tasks,
      followUp: Array.isArray(parsed.followUp) ? parsed.followUp.slice(0, 10).map((item: unknown) => String(item).slice(0, 300)) : [],
      language: String(parsed.language || "Not specified").slice(0, 100),
      mode: "ai",
      note: "AI-generated organization only. Review every item against the original message."
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Analysis route error:", error);
    return NextResponse.json({ error: "Something went wrong while analyzing the message." }, { status: 500 });
  }
}
