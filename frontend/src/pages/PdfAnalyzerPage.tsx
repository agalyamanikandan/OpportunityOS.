import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  DocumentRecord,
  DocumentUploadResponse,
  Opportunity,
  StudentProfile,
} from "../types";
import { MatchRing } from "../components/MatchRing";

interface PdfAnalyzerPageProps {
  documents: DocumentRecord[];
  profile: StudentProfile | null;
  onUploadPdf: (file: File, docType: "opportunity" | "resume") => Promise<DocumentUploadResponse>;
  onDeleteDocument: (docId: number) => Promise<void>;
  onSelectOpportunity: (opp: Opportunity) => void;
  onMergeResumeIntoProfile: (suggestions: NonNullable<DocumentUploadResponse["extracted_profile_suggestions"]>) => Promise<void>;
}

export const PdfAnalyzerPage: React.FC<PdfAnalyzerPageProps> = ({
  documents,
  onUploadPdf,
  onDeleteDocument,
  onSelectOpportunity,
  onMergeResumeIntoProfile,
}) => {
  const [docType, setDocType] = useState<"opportunity" | "resume">("opportunity");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentUploadResponse | null>(null);
  const [mergedSuccess, setMergedSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setMergedSuccess(false);
    setUploading(true);
    try {
      const res = await onUploadPdf(file, docType);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract PDF.");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleMergeResume = async () => {
    if (!result?.extracted_profile_suggestions) return;
    await onMergeResumeIntoProfile(result.extracted_profile_suggestions);
    setMergedSuccess(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            PDF Upload & Intelligent Extraction
          </h1>
          <p className="text-sm text-slate-500">
            Upload an Opportunity Brochure PDF for automatic eligibility & task analysis, or upload your Resume PDF to auto-populate your skills.
          </p>
        </div>

        <a
          href="/api/documents/sample-pdf"
          download="Sample_AI_Fellowship_2027.pdf"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          <Download className="h-4 w-4" />
          Download Sample Opportunity PDF
        </a>
      </div>

      {/* Mode Selector + Upload Dropzone */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-2">
            Document Type:
          </span>
          <button
            type="button"
            onClick={() => setDocType("opportunity")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              docType === "opportunity"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Opportunity / Scholarship / Hackathon PDF
          </button>
          <button
            type="button"
            onClick={() => setDocType("resume")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              docType === "resume"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Student Resume / CV PDF
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
            dragging
              ? "border-indigo-500 bg-indigo-50/70"
              : "border-slate-300 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/30"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = "";
            }}
          />

          {uploading ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Extracting PDF text & running 4-agent intelligence pipeline...
              </p>
            </>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                <FileUp className="h-7 w-7" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-900">
                Drop your PDF here, or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-500 max-w-md">
                {docType === "opportunity"
                  ? "Extracts text, GPA/year eligibility rules, required skills, deadlines, and immediately creates a scored opportunity."
                  : "Extracts your skills, GPA, graduation year, and links from your resume so you can update your profile in one click."}
              </p>
            </>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* Latest Extraction Result */}
      {result && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Extracted: {result.document.filename}
                </h2>
                <p className="text-xs text-slate-500">
                  {result.document.page_count} page(s) • {result.document.word_count} words •{" "}
                  {result.document.detected_skills.length} skills detected
                </p>
              </div>
            </div>

            {result.created_opportunity && result.analysis && (
              <div className="flex items-center gap-4">
                <MatchRing score={result.analysis.overall_match_score} size={56} />
                <button
                  onClick={() => onSelectOpportunity(result.created_opportunity!)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Inspect Full AI Analysis
                </button>
              </div>
            )}

            {result.extracted_profile_suggestions && (
              <button
                onClick={handleMergeResume}
                disabled={mergedSuccess}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {mergedSuccess
                  ? "Skills & Info Merged into Profile!"
                  : "Apply Resume Skills to My Profile"}
              </button>
            )}
          </div>

          {/* Detected Skills */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Detected Technical & Soft Skills
            </p>
            <div className="flex flex-wrap gap-1.5">
              {result.document.detected_skills.length > 0 ? (
                result.document.detected_skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-xs font-medium text-indigo-800"
                  >
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">No catalog skills detected.</span>
              )}
            </div>
          </div>

          {/* Raw Extracted Text */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Extracted PDF Text Preview
            </p>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 font-mono">
              {result.document.extracted_text}
            </pre>
          </div>
        </div>
      )}

      {/* Document Archive */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Uploaded PDF History ({documents.length})
        </h2>
        {documents.length === 0 ? (
          <p className="text-xs text-slate-500">
            No PDFs uploaded yet. Download the sample Opportunity PDF above and drop it in to see extraction in action!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {doc.filename}
                    </p>
                    <p className="text-xs text-slate-500">
                      Type: {doc.doc_type} • {doc.page_count} pages • {doc.word_count} words
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {doc.detected_skills.slice(0, 5).map((sk) => (
                    <span
                      key={sk}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {sk}
                    </span>
                  ))}
                  <button
                    onClick={() => void onDeleteDocument(doc.id)}
                    title="Delete uploaded document"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
