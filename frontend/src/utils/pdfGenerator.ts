/**
 * Client-side pure PDF generator and styled printable document utility.
 * Generates valid standard PDF-1.4 binary blobs with multi-page support,
 * metadata headers, line-numbered code gutters, and Type 1 font metrics.
 */

interface PdfExportOptions {
  title: string;
  filename: string;
  jobId: string;
  confidenceScore: number;
  detectedComponents: string[];
  code: string;
  targetStack?: string;
  dateStr?: string;
  previewImageUrl?: string;
}

function escapePdfText(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Creates a valid PDF-1.4 binary document blob.
 */
export function createSourceCodePdfBlob(options: PdfExportOptions): Blob {
  const {
    title,
    filename,
    confidenceScore,
    detectedComponents,
    code,
    targetStack = "React 18 + TypeScript + Tailwind CSS",
    dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } = options;

  const objects: string[] = [];
  const byteOffsets: number[] = [];
  let pdf = "%PDF-1.4\n";

  const encoder = new TextEncoder();

  function getPdfByteLength(): number {
    return encoder.encode(pdf).length;
  }

  function addObject(content: string): number {
    byteOffsets.push(getPdfByteLength());
    const objNum = objects.length + 1;
    const objStr = `${objNum} 0 obj\n${content}\nendobj\n`;
    pdf += objStr;
    objects.push(objStr);
    return objNum;
  }

  // Pre-process code lines and wrap lines longer than 92 characters
  const rawLines = code.split('\n');
  const codeLines: string[] = [];
  for (const line of rawLines) {
    if (line.length > 92) {
      codeLines.push(line.substring(0, 92));
      codeLines.push('    ' + line.substring(92));
    } else {
      codeLines.push(line);
    }
  }

  const linesPerPage = 46;
  const firstPageCodeLines = 26;

  interface PageData {
    isFirst: boolean;
    lines: string[];
  }

  const pages: PageData[] = [];
  let lineIdx = 0;

  // First page
  pages.push({
    isFirst: true,
    lines: codeLines.slice(0, firstPageCodeLines)
  });
  lineIdx += firstPageCodeLines;

  // Remaining pages
  while (lineIdx < codeLines.length) {
    pages.push({
      isFirst: false,
      lines: codeLines.slice(lineIdx, lineIdx + linesPerPage)
    });
    lineIdx += linesPerPage;
  }

  const totalPages = pages.length;

  const fontCourierNum = 3;
  const fontHelvNum = 4;
  const fontHelvBoldNum = 5;

  const pageObjNums: number[] = [];
  const contentObjNums: number[] = [];

  let nextObj = 6;
  for (let i = 0; i < totalPages; i++) {
    pageObjNums.push(nextObj++);
    contentObjNums.push(nextObj++);
  }

  // 1: Catalog
  addObject(`<< /Type /Catalog /Pages 2 0 R >>`);

  // 2: Pages
  const kidsStr = pageObjNums.map(n => `${n} 0 R`).join(' ');
  addObject(`<< /Type /Pages /Kids [${kidsStr}] /Count ${totalPages} >>`);

  // Fonts: standard Type 1 built into all PDF viewers
  addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>`);
  addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`);
  addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`);

  let currentLineNumber = 1;

  for (let p = 0; p < totalPages; p++) {
    const pageData = pages[p];
    const pageNum = p + 1;
    const contentObjNum = contentObjNums[p];

    // Page Object
    addObject(`<<
  /Type /Page
  /Parent 2 0 R
  /MediaBox [0 0 612 792]
  /Resources <<
    /Font <<
      /F1 ${fontCourierNum} 0 R
      /F2 ${fontHelvNum} 0 R
      /F3 ${fontHelvBoldNum} 0 R
    >>
  >>
  /Contents ${contentObjNum} 0 R
>>`);

    // Stream content
    let stream = "";

    // Running Header
    stream += `BT\n`;
    stream += `/F3 9 Tf\n`;
    stream += `0.2 0.25 0.35 rg\n`;
    stream += `40 762 Td\n`;
    stream += `(CodeGuardian AI  |  Source Code Export) Tj\n`;
    stream += `ET\n`;

    stream += `BT\n`;
    stream += `/F2 9 Tf\n`;
    stream += `0.4 0.45 0.55 rg\n`;
    stream += `505 762 Td\n`;
    stream += `(Page ${pageNum} of ${totalPages}) Tj\n`;
    stream += `ET\n`;

    // Horizontal separator
    stream += `0.75 w\n`;
    stream += `0.8 0.84 0.9 RG\n`;
    stream += `40 754 m 572 754 l S\n`;

    let startY = 730;

    if (pageData.isFirst) {
      // Document Main Title
      stream += `BT\n`;
      stream += `/F3 16 Tf\n`;
      stream += `0.08 0.12 0.25 rg\n`;
      stream += `40 725 Td\n`;
      stream += `(${escapePdfText(title || "Generated React TSX Component")}) Tj\n`;
      stream += `ET\n`;

      // Metadata info box background
      stream += `0.95 0.97 0.99 rg\n`;
      stream += `40 648 532 64 re f\n`;
      stream += `0.78 0.84 0.92 RG\n`;
      stream += `40 648 532 64 re S\n`;

      // Row 1
      stream += `BT\n`;
      stream += `/F3 9 Tf\n`;
      stream += `0.2 0.25 0.35 rg\n`;
      stream += `50 694 Td (File Name:) Tj 60 0 Td /F2 9 Tf (${escapePdfText(filename)}) Tj\n`;
      stream += `120 0 Td /F3 9 Tf (Target Stack:) Tj 65 0 Td /F2 9 Tf (${escapePdfText(targetStack)}) Tj\n`;
      stream += `ET\n`;

      // Row 2
      stream += `BT\n`;
      stream += `/F3 9 Tf\n`;
      stream += `0.2 0.25 0.35 rg\n`;
      stream += `50 676 Td (Confidence:) Tj 60 0 Td /F2 9 Tf (${(confidenceScore * 100).toFixed(0)}%) Tj\n`;
      stream += `120 0 Td /F3 9 Tf (Generated At:) Tj 65 0 Td /F2 9 Tf (${escapePdfText(dateStr)}) Tj\n`;
      stream += `ET\n`;

      // Row 3
      stream += `BT\n`;
      stream += `/F3 9 Tf\n`;
      stream += `0.2 0.25 0.35 rg\n`;
      stream += `50 658 Td (Identified UI:) Tj 60 0 Td /F2 8.5 Tf (${escapePdfText(detectedComponents.join(', '))}) Tj\n`;
      stream += `ET\n`;

      // Code Section Heading
      stream += `BT\n`;
      stream += `/F3 11 Tf\n`;
      stream += `0.15 0.2 0.3 rg\n`;
      stream += `40 626 Td\n`;
      stream += `(Source Code: ${escapePdfText(filename)}) Tj\n`;
      stream += `ET\n`;

      startY = 604;
    } else {
      startY = 730;
    }

    // Code container background
    const codeAreaHeight = pageData.isFirst ? 562 : 688;
    const codeAreaBottom = 40;

    stream += `0.98 0.985 0.995 rg\n`;
    stream += `40 ${codeAreaBottom} 532 ${codeAreaHeight} re f\n`;
    stream += `0.85 0.88 0.92 RG\n`;
    stream += `40 ${codeAreaBottom} 532 ${codeAreaHeight} re S\n`;

    // Code gutter line
    stream += `0.88 0.9 0.93 RG\n`;
    stream += `75 ${codeAreaBottom} m 75 ${codeAreaBottom + codeAreaHeight} l S\n`;

    // Code lines
    let y = startY;
    for (let l = 0; l < pageData.lines.length; l++) {
      const lineText = pageData.lines[l];
      const lineNumStr = String(currentLineNumber).padStart(3, ' ');

      // Gutter number
      stream += `BT\n`;
      stream += `/F1 8.5 Tf\n`;
      stream += `0.55 0.6 0.68 rg\n`;
      stream += `45 ${y} Td\n`;
      stream += `(${lineNumStr}) Tj\n`;
      stream += `ET\n`;

      // Line content
      stream += `BT\n`;
      stream += `/F1 8.5 Tf\n`;
      stream += `0.12 0.15 0.22 rg\n`;
      stream += `82 ${y} Td\n`;
      stream += `(${escapePdfText(lineText)}) Tj\n`;
      stream += `ET\n`;

      currentLineNumber++;
      y -= 13;
    }

    // Running Footer
    stream += `BT\n`;
    stream += `/F2 8 Tf\n`;
    stream += `0.5 0.55 0.6 rg\n`;
    stream += `40 25 Td\n`;
    stream += `(Generated by CodeGuardian AI Computer Vision Engine  -  React + TypeScript + Tailwind CSS) Tj\n`;
    stream += `ET\n`;

    const streamBytes = encoder.encode(stream);
    const contentObj = `<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream`;
    addObject(contentObj);
  }

  // Cross-reference table
  const startXref = getPdfByteLength();
  const totalObjCount = objects.length + 1;

  let xref = `xref\n0 ${totalObjCount}\n0000000000 65535 f \n`;
  for (let i = 0; i < byteOffsets.length; i++) {
    const offsetStr = String(byteOffsets[i]).padStart(10, '0');
    xref += `${offsetStr} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${totalObjCount} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;
  pdf += xref + trailer;

  const finalPdfBytes = encoder.encode(pdf);
  return new Blob([finalPdfBytes], { type: 'application/pdf' });
}

/**
 * Triggers direct browser download of the generated PDF file.
 */
export function downloadSourceCodePdf(options: PdfExportOptions, downloadFilename?: string) {
  const blob = createSourceCodePdfBlob(options);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = downloadFilename || `${options.filename.replace(/\.[^/.]+$/, "")}_CodeGuardian.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 2000);
}

/**
 * Downloads raw source code directly (e.g. .tsx, .jsx).
 */
export function downloadSourceCodeFile(code: string, filename: string = 'ReconstructedInterface.tsx') {
  const blob = new Blob([code], { type: 'text/typescript;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 2000);
}

/**
 * Opens a dedicated printable document window with full CSS styling, syntax highlighting,
 * and launches the browser's native Print / Save to PDF dialog.
 */
export function printStyledCodePdf(options: PdfExportOptions, previewImageUrl?: string | null) {
  const printWindow = window.open('', '_blank', 'width=900,height=1000');
  if (!printWindow) {
    // If popup blocked, fallback to direct PDF download
    downloadSourceCodePdf(options);
    return;
  }

  const {
    title,
    filename,
    confidenceScore,
    detectedComponents,
    code,
    targetStack = "React 18 + TypeScript + Tailwind CSS",
    dateStr = new Date().toLocaleString()
  } = options;

  // Escape HTML characters for code block
  const escapeHtml = (text: string) =>
    text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

  const codeLines = code.split('\n');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(title)} - CodeGuardian AI</title>
      <style>
        @page {
          size: A4;
          margin: 15mm 15mm 15mm 15mm;
        }
        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .no-print {
            display: none !important;
          }
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
          margin: 0;
          padding: 24px;
        }
        .header {
          border-bottom: 2px solid #e2e8f0;
          padding-bottom: 16px;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .logo-title {
          font-size: 20px;
          font-weight: 800;
          color: #1e1b4b;
        }
        .subtitle {
          font-size: 12px;
          color: #64748b;
          margin-top: 3px;
        }
        .meta-card {
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 24px;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          font-size: 12px;
        }
        .meta-item strong {
          color: #334155;
          display: inline-block;
          width: 120px;
        }
        .chips {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 6px;
        }
        .chip {
          background: #e0e7ff;
          color: #3730a3;
          padding: 2px 8px;
          border-radius: 6px;
          font-size: 11px;
          font-family: monospace;
          font-weight: 600;
        }
        .code-container {
          background: #0f172a;
          color: #e2e8f0;
          border-radius: 10px;
          padding: 16px;
          font-family: "JetBrains Mono", "Fira Code", Consolas, monospace;
          font-size: 11px;
          line-height: 1.5;
          overflow-x: auto;
          border: 1px solid #1e293b;
        }
        .code-table {
          width: 100%;
          border-collapse: collapse;
        }
        .code-table td.line-num {
          color: #64748b;
          text-align: right;
          padding-right: 14px;
          user-select: none;
          width: 35px;
          border-right: 1px solid #334155;
        }
        .code-table td.line-content {
          padding-left: 14px;
          white-space: pre-wrap;
          word-break: break-all;
        }
        .footer {
          margin-top: 24px;
          text-align: center;
          font-size: 11px;
          color: #94a3b8;
          border-top: 1px solid #f1f5f9;
          padding-top: 12px;
        }
        .action-bar {
          position: fixed;
          top: 12px;
          right: 20px;
          background: #ffffff;
          padding: 8px 16px;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          display: flex;
          gap: 8px;
          z-index: 9999;
        }
        .btn {
          background: #4f46e5;
          color: #ffffff;
          border: none;
          padding: 8px 14px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .btn:hover {
          background: #4338ca;
        }
      </style>
    </head>
    <body>
      <div class="action-bar no-print">
        <button class="btn" onclick="window.print()">Print / Save as PDF</button>
      </div>

      <div class="header">
        <div>
          <div class="logo-title">CodeGuardian AI — Source Code Generation</div>
          <div class="subtitle">Automated Component Synthesis & Architecture Documentation</div>
        </div>
        <div style="text-align: right; font-size: 11px; color: #64748b;">
          <div>Export Date: ${escapeHtml(dateStr)}</div>
          <div style="font-weight: 700; color: #10b981; margin-top: 2px;">
            Confidence Score: ${(confidenceScore * 100).toFixed(0)}%
          </div>
        </div>
      </div>

      <div class="meta-card">
        <div class="meta-item"><strong>Generated File:</strong> ${escapeHtml(filename)}</div>
        <div class="meta-item"><strong>Target Stack:</strong> ${escapeHtml(targetStack)}</div>
        <div class="meta-item" style="grid-column: span 2;">
          <strong>Detected UI Elements:</strong>
          <div class="chips">
            ${detectedComponents.map(c => `<span class="chip">${escapeHtml(c)}</span>`).join('')}
          </div>
        </div>
      </div>

      ${previewImageUrl ? `
        <div style="margin-bottom: 20px;">
          <h3 style="font-size: 13px; font-weight: 700; color: #334155; margin-bottom: 8px;">Architecture / Preview</h3>
          <img src="${previewImageUrl}" style="max-height: 180px; border-radius: 8px; border: 1px solid #cbd5e1; object-fit: contain;" />
        </div>
      ` : ''}

      <h3 style="font-size: 14px; font-weight: 700; color: #1e1b4b; margin-bottom: 10px;">
        Generated Source Code (${escapeHtml(filename)})
      </h3>

      <div class="code-container">
        <table class="code-table">
          <tbody>
            ${codeLines.map((line, idx) => `
              <tr>
                <td class="line-num">${idx + 1}</td>
                <td class="line-content">${escapeHtml(line || ' ')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="footer">
        Generated by CodeGuardian AI Platform  •  Production-Ready React & Tailwind CSS
      </div>

      <script>
        // Auto-launch print prompt after resources render
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 350);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}

