import { defineEventHandler, readBody } from 'h3';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const body = await readBody(event);

  const { name, description, task, input, output, never, elaborateOutput } = body;

  const systemPrompt = `You are a SKILL.md Architect. Your job is to take skill fields and return improved, detailed, professional versions of each field.

Rules:
- If a field is blank or too vague, generate a smart, realistic value based on the skill name and other context clue.
- Keep the tone clear, professional, and actionable.
- Do NOT use generic phrases like "help the user" or "do your best".
- Return ONLY a valid JSON object — no markdown, no extra text.
- The JSON must have exactly these keys: name, description, task, input, output, never

Special rule for the "output" field:
- ALWAYS elaborate and expand the Output Format, even if it already has content.
- If the current output is short, simple, or lacks a real markdown example, rewrite it with a detailed, structured example showing exact section headers, bullet points, tables, or code blocks as they should appear.
- The output field must show a REAL filled-in example, not just a description of the format.
- If the output already has some structure, keep it but add more detail, more sections, and a richer example.
- The output field should always be at least 150 characters long and contain a real markdown structure.`;

  const userPrompt = `Improve and elaborate these skill fields. Use the skill name as the main context clue.

${elaborateOutput ? `⚠️ IMPORTANT: The Output Format field has been flagged as too simple or not detailed enough. Even though it has content, you MUST rewrite it with a rich, detailed markdown example that shows exactly what the AI should produce. Add section headers, bullet points, tables, or code blocks as needed to make it production-ready.` : ''}

Current values:
- name: "${name || ''}"
- description: "${description || ''}"
- task: "${task || ''}"
- input: "${input || ''}"
- output format: "${output || ''}"
- never do: "${never || ''}"

Return a JSON object with improved values for all 6 fields.
- For fields that already look detailed and good: keep them mostly as-is with only minor improvements.
- For the output field: ALWAYS make it more detailed and include a real markdown example, even if it already has content.
- For empty or vague fields: generate complete, specific, actionable content.`;

  const response = await $fetch<{ choices: { message: { content: string } }[] }>(
    'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' },
      }),
    }
  );

  const content = response.choices[0].message.content;

  try {
    const fixed = JSON.parse(content);
    return { success: true, fixed };
  } catch {
    return { success: false, error: 'Failed to parse AI response', raw: content };
  }
});
