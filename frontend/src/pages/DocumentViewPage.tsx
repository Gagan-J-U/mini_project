
import { ChevronLeft, FileText, Search, ZoomIn, ZoomOut } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import {
  Document as PdfDocument,
  Page as PdfPage,
  pdfjs
} from "react-pdf";

import { useNavigate, useParams } from "react-router-dom";

import pdfWorker from "pdfjs-dist/build/pdf.worker.min?url";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Button } from "../components/ui/button";
import { EmptyState } from "../components/ui/empty-state";
import { Skeleton } from "../components/ui/skeleton";
import { api } from "../lib/api";
import { useAppStore } from "../store/app-store";


pdfjs.GlobalWorkerOptions.workerSrc =
  pdfWorker;


type Params = {
  documentId: string;
};

export function DocumentViewPage() {
  const navigate = useNavigate();
  const { documentId } = useParams<Params>();

  const token = useAppStore((s) => s.token);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.25);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const docId = useMemo(() => {
    if (!documentId || !token) return null;
    return documentId;
  }, [documentId, token]);

  // If token is missing, viewer will not attempt to fetch the PDF.


  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  async function ensureBlobUrl() {
    if (!docId || !token) return null;
    if (blobUrl) return blobUrl;

    try {
      const res = await fetch(`${api.baseUrl}/documents/view/${docId}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.detail ?? "Failed to load PDF");
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      setBlobUrl(objectUrl);
      return objectUrl;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load PDF";
      setError(msg);
      return null;
    }
  }


  const viewer = (
    <div className="min-h-0 flex-1 overflow-y-auto p-6">

      <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            aria-label="Back"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">PDF Viewer</h1>
              <p className="text-xs text-muted">Use search + page navigation and zoom</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2 py-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                disabled={!numPages || pageNumber <= 1}
              >
                <ChevronLeft className="h-4 w-4 rotate-180" />
              </Button>
              <span className="text-xs text-muted">Page</span>
              <input
                className="w-14 rounded-md border border-line bg-card px-2 py-1 text-xs outline-none"
                type="number"
                value={pageNumber}
                min={1}
                max={numPages ?? undefined}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setPageNumber(Math.min(Math.max(1, v), numPages ?? v));
                }}
              />
              <span className="text-xs text-muted">/ {numPages ?? "…"}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPageNumber((p) => (numPages ? Math.min(numPages, p + 1) : p + 1))}
                disabled={!numPages || (pageNumber >= numPages)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2 py-1">
              <ZoomOut className="h-4 w-4 text-muted" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setScale((s) => Math.max(0.6, s - 0.1))}
              >
                -
              </Button>
              <span className="text-xs text-muted">{Math.round(scale * 100)}%</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setScale((s) => Math.min(3, s + 0.1))}
              >
                +
              </Button>
              <ZoomIn className="h-4 w-4 text-muted" />
            </div>

            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-1">
              <Search className="h-4 w-4 text-muted" />
              <span className="text-xs text-muted">(Search selection supported in later phase)</span>
            </div>
          </div>
        </div>

        {loading && (
          <div className="mt-6 space-y-3">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-[720px] w-full" />
          </div>
        )}

        {error && (
          <div className="mt-6">
            <EmptyState icon={FileText} title="Unable to load PDF" description={error} />
          </div>
        )}

        {!error && (
          <div className="mt-6 flex justify-center">
            <PDFViewer
              docId={docId}
              token={token ?? ""}
              blobUrl={blobUrl}
              setLoading={setLoading}
              setNumPages={setNumPages}
              pageNumber={pageNumber}
              numPages={numPages}
              scale={scale}
              ensureBlobUrl={ensureBlobUrl}
            />
          </div>

        )}

      </div>
    </div>
  );

  return viewer;
}


function PDFViewer({
  docId,
  token,
  blobUrl,
  setLoading,
  setNumPages,
  pageNumber,
  numPages,
  scale,
  ensureBlobUrl,
}: {
  docId: string | null;
  token: string;
  blobUrl: string | null;
  setLoading: (v: boolean) => void;
  setNumPages: (n: number) => void;
  pageNumber: number;
  numPages: number | null;
  scale: number;
  ensureBlobUrl: () => Promise<string | null>;
}) {
  if (!docId) {
    return null;
  }

  // Load blob URL once to allow Authorization-controlled fetching.
  // react-pdf expects a URL/Blob URL.
  return (
    <SecurePdfDocument
      token={token}
      docId={docId}
      blobUrl={blobUrl}
      ensureBlobUrl={ensureBlobUrl}
      setLoading={setLoading}
      onNumPages={setNumPages}
    >
      {({ pdfSource }) => (
        <PdfDocument
          file={pdfSource}
          onLoadSuccess={(pdf: any) => {
            console.log("Pages:", pdf.numPages);
            setNumPages(pdf.numPages);
          }}
        >
          {numPages &&
            Array.from({ length: numPages }, (_, index) => (
              <PdfPage
                key={index}
                pageNumber={index + 1}
                width={900}
              />
            ))}
        </PdfDocument>
      )}
    </SecurePdfDocument>
  );
}

function SecurePdfDocument({
  token,
  docId,
  blobUrl,
  ensureBlobUrl,
  setLoading,
  onNumPages,
  children,
}: {
  token: string;
  docId: string;
  blobUrl: string | null;
  ensureBlobUrl: () => Promise<string | null>;
  setLoading: (v: boolean) => void;
  onNumPages: (n: number) => void;
  children: (args: { pdfSource: string }) => React.ReactNode;
}) {
  const [pdfSource, setPdfSource] = useState<string | null>(blobUrl);

  useEffect(() => {
    if (!pdfSource) {
      void ensureBlobUrl().then((url) => {
        if (url) {
          setPdfSource(url);
          setLoading(false);
        }
      });
    }
  }, [pdfSource, ensureBlobUrl, setLoading]);

  return pdfSource ? children({ pdfSource }) : null;

}

