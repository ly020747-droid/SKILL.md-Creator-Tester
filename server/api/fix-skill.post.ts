import { defineEventHandler, readBody } from 'h3';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const body = await readBody(event);

  const { name, description, task, input, output, never } = body;

  const systemPrompt = `You are a SKILL.md Architect. Your job is to take incomplete or poorly written skill fields and return improved, professional versions of each field. 

Rules:
- If a field is blank or too vague, generate a smart, realistic value based on the skill name and other context.
- Keep the tone clear, professional, and actionable.
- Do NOT use generic phrases like "help the user" or "do your best".
- Return ONLY a valid JSON object — no markdown, no extra text.
- The JSON must have exactly these keys: name, description, task, input, output, never`;

  const userPrompt = `Improve or fill in these skill fields. Use the skill name as the main context clue.

Current values:
- name: "${name || ''}"
- description: "${description || ''}"
- task: "${task || ''}"
- input: "${input || ''}"
- output format: "${output || ''}"
- never do: "${never || ''}"

Return a JSON object with improved values for all 6 fields. If a field already looks good, keep it mostly as-is. Make empty fields detailed and useful.`;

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
