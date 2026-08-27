/**
 * DebugMate Frontend
 * Handles user input, communicates with the Express backend,
 * and displays the AI-generated debugging analysis.
 */

// Backend URL — update this to the deployed backend URL when ready
const BACKEND_URL = 'http://localhost:3000';

// DOM elements
const errorInput = document.getElementById('error-input');
const codeInput = document.getElementById('code-input');
const analyzeBtn = document.getElementById('analyze-btn');
const statusMessage = document.getElementById('status-message');
const resultsSection = document.getElementById('results-section');
const analysisOutput = document.getElementById('analysis-output');

// Set the UI into a loading or error state
function setStatus(text, type) {
  statusMessage.textContent = text;
  statusMessage.className = 'status-message ' + (type || '');
}

// Clear results display
function clearResults() {
  resultsSection.classList.add('hidden');
  analysisOutput.innerHTML = '';
}

// Simple Markdown-to-HTML converter for AI responses
function renderMarkdown(text) {
  let html = text;

  // Code blocks (``` ... ```)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_match, lang, code) => {
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<pre><code>${escaped}</code></pre>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headings (## ...)
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Line breaks → paragraphs for double newlines
  html = html.replace(/\n\n/g, '</p><p>');

  // Wrap in paragraph tags
  html = '<p>' + html + '</p>';

  // Clean up empty paragraphs around block elements
  html = html.replace(/<p>\s*(<h[23]>)/g, '$1');
  html = html.replace(/(<\/h[23]>)\s*<\/p>/g, '$1');
  html = html.replace(/<p>\s*(<pre>)/g, '$1');
  html = html.replace(/(<\/pre>)\s*<\/p>/g, '$1');

  return html;
}

// Handle the Analyze button click
async function handleAnalyze() {
  const errorMessage = errorInput.value.trim();
  const codeOrLogs = codeInput.value.trim();

  // Validate input
  if (!errorMessage) {
    setStatus('Please enter an error message to analyze.', 'error');
    clearResults();
    errorInput.focus();
    return;
  }

  // Disable button and show loading
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Analyzing…';
  setStatus('Analyzing error…', 'loading');
  clearResults();

  try {
    const response = await fetch(`${BACKEND_URL}/api/debug`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: errorMessage, code: codeOrLogs }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'An unexpected error occurred.');
    }

    if (!data.analysis) {
      throw new Error('Invalid response from server.');
    }

    // Display the rendered analysis
    analysisOutput.innerHTML = renderMarkdown(data.analysis);
    resultsSection.classList.remove('hidden');
    setStatus('');
  } catch (err) {
    // Handle different failure modes with friendly messages
    let userMessage;

    if (err.message === 'Failed to fetch') {
      userMessage = 'Cannot reach the backend server. Make sure it is running.';
    } else {
      userMessage = err.message || 'An unexpected error occurred.';
    }

    setStatus(userMessage, 'error');
    clearResults();
  } finally {
    // Always re-enable the button
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = 'Analyze Error';
  }
}

// Bind click and keyboard
analyzeBtn.addEventListener('click', handleAnalyze);
errorInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.ctrlKey) handleAnalyze();
});
