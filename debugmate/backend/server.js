require('dotenv').config();

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Validate required environment variable
function getApiKey() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    throw new Error('OPENROUTER_API_KEY is not configured on the server.');
  }
  return key;
}

// Build the structured debugging prompt for the AI
function buildDebugPrompt(errorMessage, codeOrLogs) {
  let prompt = `You are a senior software debugging assistant. A developer has encountered the following error:\n\nError: ${errorMessage}\n`;

  if (codeOrLogs && codeOrLogs.trim()) {
    prompt += `\nRelevant code or logs:\n\`\`\`\n${codeOrLogs}\n\`\`\`\n`;
  }

  prompt += `
Provide a practical debugging analysis with these four sections, each clearly labeled with its heading on its own line:

## Likely Cause
Explain the most likely reason for the error.

## Why It Happens
Explain the underlying technical reason.

## How To Fix It
Give clear steps the developer can follow.

## Example Fix
Provide corrected code or a concrete example when enough information is available.

Rules:
- Be specific.
- Use the supplied information as the primary evidence.
- Do not invent missing information.
- If there are multiple possible causes, explain them.
- Do not claim certainty when the evidence is insufficient.
- Keep the response practical.
- Avoid unnecessary explanations.`;

  return prompt;
}

// Call OpenRouter to generate the debugging analysis
async function generateDebugAnalysis(errorMessage, codeOrLogs) {
  const apiKey = getApiKey();
  const prompt = buildDebugPrompt(errorMessage, codeOrLogs);

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://debugmate.app',
      'X-Title': 'DebugMate',
    },
    body: JSON.stringify({
      // Using a cost-effective model that performs well for debugging tasks
      model: 'mistralai/mistral-7b-instruct',
      messages: [
        { role: 'user', content: prompt }
      ],
      max_tokens: 1024,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('OpenRouter API error:', response.status, errorBody);
    throw new Error('AI service returned an error. Please try again later.');
  }

  const data = await response.json();

  if (!data.choices || !data.choices[0] || !data.choices[0].message) {
    throw new Error('AI service returned an unexpected response format.');
  }

  return data.choices[0].message.content;
}

// Main debugging route
app.post('/api/debug', async (req, res) => {
  const { error: errorMessage, code: codeOrLogs } = req.body;

  // Validate the error field
  if (!errorMessage || !errorMessage.trim()) {
    return res.status(400).json({
      error: 'Error message is required. Please provide an error message to analyze.',
    });
  }

  try {
    const analysis = await generateDebugAnalysis(errorMessage.trim(), codeOrLogs || '');
    res.json({ analysis });
  } catch (err) {
    console.error('Debug analysis failed:', err.message);
    res.status(502).json({
      error: 'Failed to generate analysis. The AI service may be temporarily unavailable. Please try again.',
    });
  }
});

// Start the server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`DebugMate backend running on port ${PORT}`);
});
