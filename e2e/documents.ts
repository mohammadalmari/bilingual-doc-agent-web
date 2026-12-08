/**
 * The documents the stand-in API (`fake-api.mts`) serves files for. Each
 * is a PDF made here, with one line of text on each page that says which
 * page it is, so a test can see which page the viewer shows.
 *
 * Made, not kept as a file: nothing binary in the repo, and the text on
 * each page is in plain sight.
 */

/** What page `page` of a fixture PDF says. */
export function pageText(page: number): string {
  return `This is page ${page} of the fixture.`;
}

/** A PDF of `count` pages, each a US Letter page with `pageText` on it. */
export function fixturePdf(count: number): Uint8Array {
  // Objects 1 and 2 are the catalogue and the page tree, 3 the font; then a
  // page and its content for each page.
  const objects: string[] = [];
  const pageIds = Array.from({ length: count }, (_, index) => 4 + index * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${count} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  pageIds.forEach((id, index) => {
    const content = `BT /F1 24 Tf 72 700 Td (${pageText(index + 1)}) Tj ET`;
    objects[id] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${id + 1} 0 R >>`;
    objects[id + 1] =
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const table = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`;
  // Every character is ASCII: one byte each, so the offsets hold.
  return new TextEncoder().encode(pdf);
}

/** A spreadsheet document: the stand-in serves its file as one. */
export const spreadsheetId = "water-tariffs-2023";

/** A sheet of the spreadsheet, as the API's rows endpoint answers for it. */
export type FixtureSheet = {
  columns: { name: string; header: string; type: string }[];
  // By row number in the sheet. A row the sheet left empty is not here.
  rows: Record<number, (number | string | null)[]>;
};

/**
 * The spreadsheet's one sheet with a table. Its name is Arabic with a
 * space, so the app must encode it; a header and a governorate are in
 * English, and a change is negative, so the table mixes directions.
 */
export const tariffSheetName = "التعرفة 2023";

export const documentSheets: Record<string, Record<string, FixtureSheet>> = {
  [spreadsheetId]: {
    [tariffSheetName]: {
      columns: [
        { name: "governorate", header: "المحافظة", type: "text" },
        { name: "tariff_jod_m3", header: "Tariff (JOD/m³)", type: "numeric" },
        { name: "change", header: "التغير", type: "numeric" },
      ],
      rows: {
        2: ["عمّان", 1.25, -0.15],
        3: ["Irbid", 0.98, 0.04],
        4: ["الزرقاء", 1.1, -0.2],
        // Row 5 is empty in the sheet.
        6: ["العقبة", 0.87, 0],
      },
    },
  },
};

/** The files the stand-in serves, by document id. */
export const documentFiles: Record<string, Uint8Array> = {
  // Not a real workbook: only its type matters, and the app never sends it.
  [spreadsheetId]: new TextEncoder().encode("PK"),
  // Long enough to be more than one 64 KiB range, so the viewer must ask
  // for a second.
  "annual-report-2023": fixturePdf(400),
};
