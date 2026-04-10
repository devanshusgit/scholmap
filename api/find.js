export default async function handler(req, res) {
  // CORS headers for all origins
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    state = '',
    level = '',
    stream = '',
    income = '',
    category = '',
    gender = '',
    marks = '',
  } = req.body || {};

  const prompt = `You are a scholarship counselor in India with deep knowledge of all central government, state government, and private scholarships available in 2024-2025.

A student has provided the following profile:
- State: ${state}
- Stream/Course: ${stream}
- Current Education Level: ${level}
- Annual Family Income: ${income}
- Category: ${category}
- Gender: ${gender}
- Marks/Percentage: ${marks}

Return ONLY a JSON array — no markdown, no backticks, no explanation. Just raw JSON array.

Each item in the array must have:
{
  "name": "Full official scholarship name",
  "provider": "Ministry / Organization name",
  "amount": "Annual amount in rupees e.g. ₹12,000/year",
  "eligibility": "2-3 sentence plain English eligibility summary",
  "deadline": "Typical application deadline month e.g. October-November",
  "applyLink": "Official portal URL e.g. scholarships.gov.in or nsp.gov.in",
  "type": "Central Government / State Government / Private / NGO",
  "documentsNeeded": ["list of 3-5 key documents typically needed"],
  "difficulty": "Easy / Medium / Hard to apply",
  "matchScore": 95
}

Return between 6 to 12 scholarships that this student realistically qualifies for, sorted by matchScore descending. Include real scholarships only — NSP, PFMS, state portals, Buddy4Study, Vidyasaarathi etc. Set matchScore as a number 1-100 based on how well the student profile fits.`;

  try {
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.2,
        max_tokens: 3000,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
    });

    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      console.error('Groq API error:', groqResponse.status, errorText);
      return res.status(500).json({ error: 'groq_api_error', detail: errorText });
    }

    const groqData = await groqResponse.json();
    const rawContent = groqData.choices?.[0]?.message?.content || '';

    // Strip any accidental markdown fences
    const cleaned = rawContent.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

    let scholarships;
    try {
      scholarships = JSON.parse(cleaned);
    } catch {
      console.error('JSON parse failed. Raw content:', cleaned);
      return res.status(200).json({ error: 'parse_failed', raw: cleaned });
    }

    return res.status(200).json(scholarships);
  } catch (err) {
    console.error('Unexpected error:', err);
    return res.status(500).json({ error: 'server_error', detail: err.message });
  }
}
