"use client";

import { useEffect, useRef, useState } from "react";

import { totalLength } from "@/lib/document";

import "pdfjs-dist/web/pdf_viewer.css";

type Status = "loading" | "shown" | "failed";

// pdf.js's own size for a part of a file.
const RANGE_BYTES = 65_536;

/**
 * A PDF, shown by pdf.js's own viewer, scrolled to one physical page and
 * fitted to the panel's width.
 *
 * `url` is this app's own route: the parts pdf.js needs are asked of it as
 * byte ranges, with the session cookie, and never of the API.
 *
 * The page's text can be selected. Nothing is highlighted, and nothing in
 * the PDF runs: no scripts, no forms, no links.
 */
export function PdfViewer({
  url,
  page,
  label,
  text,
  onSessionEnded,
}: {
  url: string;
  // The physical page, from 1.
  page: number;
  // Names the scrolling area for a screen reader.
  label: string;
  text: { loading: string; failed: string };
  // The session ended: trying again would fail the same way.
  onSessionEnded: () => void;
}) {
  const container = useRef<HTMLDivElement | null>(null);
  const viewerElement = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  // The caller's latest callback: a new one is no reason to load the
  // document again.
  const sessionEnded = useRef(onSessionEnded);
  useEffect(() => {
    sessionEnded.current = onSessionEnded;
  });

  useEffect(() => {
    let ended = false;
    const cleanups: (() => void)[] = [];

    async function show() {
      // Loaded here, in the browser: pdf.js needs one, and the server never
      // renders a PDF.
      const pdfjs = await import("pdfjs-dist");
      // The viewer reads pdf.js from here, not from an import.
      (globalThis as { pdfjsLib?: unknown }).pdfjsLib = pdfjs;
      const { EventBus, PDFViewer } =
        await import("pdfjs-dist/web/pdf_viewer.mjs");
      if (ended || !container.current || !viewerElement.current) {
        return;
      }
      if (!pdfjs.GlobalWorkerOptions.workerPort) {
        // One worker for every document the page opens.
        pdfjs.GlobalWorkerOptions.workerPort = new Worker(
          new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
          { type: "module" }
        );
      }

      const eventBus = new EventBus();
      const viewer = new PDFViewer({
        container: container.current,
        viewer: viewerElement.current,
        eventBus,
        annotationMode: pdfjs.AnnotationMode.DISABLE,
        // The editing tools (highlight, ink, text) stay off.
        annotationEditorMode: pdfjs.AnnotationEditorType.DISABLE,
      });
      eventBus.on("pagesinit", () => {
        viewer.currentScaleValue = "page-width";
        // A page past the end is ignored: the first page stays shown.
        viewer.currentPageNumber = page;
        setStatus("shown");
      });

      const fitWidth = new ResizeObserver(() => {
        if (viewer.pagesCount > 0) {
          viewer.currentScaleValue = "page-width";
        }
      });
      fitWidth.observe(container.current);
      cleanups.push(() => fitWidth.disconnect());

      // The ranges are asked for here rather than by pdf.js: it asks for
      // ranges only when the whole file's response gives its length, and
      // Next.js leaves `Content-Length` off every streamed response a
      // Route Handler sends. A range's `Content-Range` gets through.
      const stop = new AbortController();
      cleanups.push(() => stop.abort());
      const fetchRange = async (begin: number, end: number) => {
        const response = await fetch(url, {
          headers: { Range: `bytes=${begin}-${end - 1}` },
          signal: stop.signal,
        });
        if (response.status === 401) {
          sessionEnded.current();
        }
        if (!response.ok) {
          throw new Error(`The document answered ${response.status}.`);
        }
        return {
          bytes: new Uint8Array(await response.arrayBuffer()),
          total:
            response.status === 206
              ? totalLength(response.headers.get("content-range"))
              : null,
        };
      };
      const first = await fetchRange(0, RANGE_BYTES);
      if (ended) {
        return;
      }
      let source: Parameters<typeof pdfjs.getDocument>[0];
      if (first.total === null || first.total <= first.bytes.length) {
        // The whole file came in the first answer.
        source = { data: first.bytes };
      } else {
        const transport = new pdfjs.PDFDataRangeTransport(
          first.total,
          first.bytes
        );
        transport.requestDataRange = (begin, end) => {
          fetchRange(begin, end).then(
            ({ bytes }) => transport.onDataRange(begin, bytes),
            () => {
              if (!ended) {
                setStatus("failed");
              }
            }
          );
        };
        source = { range: transport };
      }

      const loading = pdfjs.getDocument({
        ...source,
        rangeChunkSize: RANGE_BYTES,
        enableXfa: false,
        // Only the parts the pages in view need: a report can be tens of
        // megabytes.
        disableAutoFetch: true,
      });
      cleanups.push(() => void loading.destroy());
      try {
        const document = await loading.promise;
        if (!ended) {
          viewer.setDocument(document);
        }
      } catch {
        if (!ended) {
          setStatus("failed");
        }
      }
    }

    show().catch(() => {
      if (!ended) {
        setStatus("failed");
      }
    });
    return () => {
      ended = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [url, page]);

  return (
    <div className="relative min-h-0 flex-1 bg-muted">
      {status !== "shown" && (
        <p
          role={status === "failed" ? "alert" : "status"}
          // On the muted background, only the full foreground colour
          // passes WCAG AA contrast.
          className="absolute inset-x-0 top-0 z-10 p-6 text-sm text-foreground"
        >
          {status === "failed" ? text.failed : text.loading}
        </p>
      )}
      {/* pdf.js needs its container absolutely positioned. The pages are
          laid out left to right whatever the interface: a PDF's layout is
          its own. */}
      <div
        ref={container}
        dir="ltr"
        tabIndex={0}
        role="region"
        aria-label={label}
        className="absolute inset-0 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <div ref={viewerElement} className="pdfViewer" />
      </div>
    </div>
  );
}
