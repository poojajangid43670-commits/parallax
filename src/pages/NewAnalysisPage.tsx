import { AlertCircle, ArrowRight, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { EXAMPLE_REQUESTS } from '../data/demoData';
import {
  analyzeRequest,
  analyzeRequestLocalDemo,
  BackendUnavailableError,
} from '../services/api';
import { HealthResponse, ScopeAnalysis } from '../types/parallax';

interface NewAnalysisPageProps {
  health: HealthResponse;
  isCheckingHealth: boolean;
  onRetryHealth: () => Promise<HealthResponse>;
  onAnalysisCreated: (analysis: ScopeAnalysis, source: 'api' | 'demo-local') => void;
}

const MAX_CHARS = 8000;
const MIN_CHARS = 10;

export function NewAnalysisPage({
  health,
  isCheckingHealth,
  onRetryHealth,
  onAnalysisCreated,
}: NewAnalysisPageProps) {
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [rawRequest, setRawRequest] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const charCount = rawRequest.length;
  const trimmedLen = rawRequest.trim().length;

  const handleLoadExample = (exampleId: string) => {
    const found = EXAMPLE_REQUESTS.find((ex) => ex.id === exampleId);
    if (!found) return;
    setTitle(found.title);
    setClientName(found.clientName);
    setRawRequest(found.text);
    setValidationError(null);
    setApiError(null);
    setBackendUnavailable(false);
  };

  const validateInput = (): boolean => {
    setValidationError(null);
    if (trimmedLen === 0) {
      setValidationError('Please paste or type a client project request before analyzing.');
      return false;
    }
    if (trimmedLen < MIN_CHARS) {
      setValidationError(
        `Please enter at least ${MIN_CHARS} characters so PARALLAX can identify requirements and evidence.`
      );
      return false;
    }
    if (charCount > MAX_CHARS) {
      setValidationError(`Request exceeds the ${MAX_CHARS.toLocaleString()} character limit.`);
      return false;
    }
    return true;
  };

  const runBackendAnalysis = async () => {
    setApiError(null);
    setBackendUnavailable(false);

    if (!validateInput()) return;

    setIsAnalyzing(true);
    try {
      const result = await analyzeRequest({
        title: title.trim() || undefined,
        clientName: clientName.trim() || undefined,
        rawRequest: rawRequest.trim(),
      });
      onAnalysisCreated(result.analysis, result.source);
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
        setApiError(err.message);
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to complete scope analysis right now. Please try again.';
        setApiError(msg);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRunLocalDemoFallback = async () => {
    if (!validateInput()) return;
    setApiError(null);
    setBackendUnavailable(false);
    setIsAnalyzing(true);
    try {
      const result = await analyzeRequestLocalDemo({
        title: title.trim() || undefined,
        clientName: clientName.trim() || undefined,
        rawRequest: rawRequest.trim(),
      });
      onAnalysisCreated(result.analysis, result.source);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runBackendAnalysis();
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#343B38]">
          Analyze a Client Request
        </h1>
        <p className="mt-1.5 text-sm text-[#777A73]">
          Paste an email, Slack message, or discovery note. PARALLAX extracts verbatim evidence
          and flags ambiguous or missing scope items without inventing assumptions.
        </p>
      </div>

      {/* Backend Connection Notice */}
      <div
        className={`rounded-xl border px-4 py-3 text-xs leading-relaxed flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${
          health.mode === 'api'
            ? health.aiConfigured
              ? 'border-[#B9D1C2] bg-[#E8EEE8]/60 text-[#343B38]'
              : 'border-[#E4CEB4] bg-[#F7EFE4]/70 text-[#8C5A2B]'
            : 'border-[#E6C3B8] bg-[#F9ECE8]/70 text-[#9B4E38]'
        }`}
      >
        <div>
          {health.mode === 'api' ? (
            health.aiConfigured ? (
              <>
                <span className="font-semibold">Backend Connected (Gemini AI):</span> Requests are
                analyzed via <code className="font-mono text-[#557665]">POST /api/v1/analyze</code>{' '}
                with deterministic span verification.
              </>
            ) : (
              <>
                <span className="font-semibold">Backend Connected (AI Fallback Mode):</span>{' '}
                <code className="font-mono">POST /api/v1/analyze</code> is active in conservative
                deterministic mode because no server Gemini key is configured.
              </>
            )
          ) : (
            <>
              <span className="font-semibold">Backend Unavailable:</span> Could not reach{' '}
              <code className="font-mono">GET /health</code>. Start the backend server before
              running live analysis, or use Offline Demo Mode if needed.
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => void onRetryHealth()}
          disabled={isCheckingHealth || isAnalyzing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-[#343B38] hover:bg-white transition-colors shrink-0 self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isCheckingHealth ? 'Checking...' : 'Check Backend'}</span>
        </button>
      </div>

      {/* Example Request Presets */}
      <div className="rounded-xl border border-[#E5E2D9] bg-white p-5">
        <p className="text-xs font-medium text-[#777A73] mb-3">
          Load a sample client request to test extraction
        </p>
        <div className="flex flex-wrap gap-2.5">
          {EXAMPLE_REQUESTS.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleLoadExample(ex.id)}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF] px-3 py-2 text-xs font-medium text-[#343B38] hover:bg-[#DCE8DF] hover:border-[#B9D1C2] transition-colors min-h-[38px] text-left"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#557665] shrink-0" aria-hidden="true" />
              <span>{ex.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Analysis Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E5E2D9] bg-white p-5 sm:p-6 space-y-5"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="project-title" className="block text-xs font-medium text-[#343B38] mb-1.5">
              Project Title <span className="text-[#777A73] font-normal">(optional)</span>
            </label>
            <input
              id="project-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Northwind Marketing Website"
              disabled={isAnalyzing}
              className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 px-3.5 py-2.5 text-sm text-[#343B38] placeholder:text-[#777A73]/70 focus:border-[#557665] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="client-name" className="block text-xs font-medium text-[#343B38] mb-1.5">
              Client Name <span className="text-[#777A73] font-normal">(optional)</span>
            </label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Northwind Studio"
              disabled={isAnalyzing}
              className="w-full rounded-lg border border-[#E5E2D9] bg-[#F7F5EF]/50 px-3.5 py-2.5 text-sm text-[#343B38] placeholder:text-[#777A73]/70 focus:border-[#557665] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-4 mb-1.5">
            <label htmlFor="client-request-text" className="block text-xs font-medium text-[#343B38]">
              Client Project Request
            </label>
            <span
              className={`font-mono text-xs tabular-nums ${
                charCount > MAX_CHARS ? 'text-[#9B4E38] font-semibold' : 'text-[#777A73]'
              }`}
            >
              {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
            </span>
          </div>

          <textarea
            id="client-request-text"
            rows={8}
            value={rawRequest}
            onChange={(e) => {
              setRawRequest(e.target.value);
              if (validationError) setValidationError(null);
            }}
            disabled={isAnalyzing}
            placeholder='Example: "Build a modern, mobile-friendly website quickly."'
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? 'request-validation-error' : undefined}
            className={`w-full rounded-lg border bg-[#F7F5EF]/40 p-4 text-sm sm:text-base leading-relaxed text-[#343B38] placeholder:text-[#777A73]/70 focus:bg-white focus:outline-none ${
              validationError
                ? 'border-[#C9826B] focus:border-[#C9826B]'
                : 'border-[#E5E2D9] focus:border-[#557665]'
            }`}
          />

          {validationError && (
            <p
              id="request-validation-error"
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#9B4E38]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#C9826B]" aria-hidden="true" />
              <span>{validationError}</span>
            </p>
          )}
        </div>

        {apiError && (
          <div
            role="alert"
            className="rounded-lg border border-[#E6C3B8] bg-[#F9ECE8] p-4 space-y-3 text-xs text-[#9B4E38]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#C9826B]" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {backendUnavailable ? 'Backend Server Unavailable' : 'Analysis Error'}
                </p>
                <p className="mt-0.5 leading-relaxed">{apiError}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pl-6">
              <button
                type="button"
                onClick={() => void runBackendAnalysis()}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9826B] bg-white px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#F7F5EF] transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry Backend Analysis</span>
              </button>

              {backendUnavailable && (
                <button
                  type="button"
                  onClick={() => void handleRunLocalDemoFallback()}
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-[#F7F5EF] px-3 py-1.5 text-xs font-medium text-[#343B38] hover:bg-[#E8EEE8] transition-colors"
                >
                  <span>Use Offline Demo Mode</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Loading State Preview */}
        {isAnalyzing && (
          <div className="rounded-lg border border-[#B9D1C2] bg-[#E8EEE8]/70 p-4 flex items-center gap-3 text-sm text-[#343B38]">
            <Loader2 className="h-4 w-4 animate-spin text-[#557665] shrink-0" aria-hidden="true" />
            <span>
              Sending request to backend, extracting requirements, quoting verbatim evidence, and
              flagging gaps...
            </span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
          <button
            type="button"
            onClick={() => {
              setTitle('');
              setClientName('');
              setRawRequest('');
              setValidationError(null);
              setApiError(null);
              setBackendUnavailable(false);
            }}
            disabled={isAnalyzing || (!rawRequest && !title && !clientName)}
            className="inline-flex items-center justify-center rounded-lg border border-[#E5E2D9] bg-white px-4 py-2.5 text-sm font-medium text-[#777A73] hover:text-[#343B38] hover:bg-[#F7F5EF] disabled:opacity-45 transition-colors min-h-[42px]"
          >
            Clear Input
          </button>

          <button
            type="submit"
            disabled={isAnalyzing}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#557665] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#466253] disabled:opacity-60 transition-colors min-h-[44px] whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Analyzing Request...</span>
              </>
            ) : (
              <>
                <span>Analyze Request</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
