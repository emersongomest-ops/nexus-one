import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import {
  extractXlsxTextFromZip,
  looksLikePdf,
  looksLikeZip,
} from "./knowledgeOffice";
import { classifyKnowledgeFile } from "./knowledgeFile";

describe("knowledge office parsers", () => {
  it("classify includes office extensions", () => {
    expect(classifyKnowledgeFile("a.pdf")).toBe("office");
    expect(classifyKnowledgeFile("a.docx")).toBe("office");
    expect(classifyKnowledgeFile("a.xlsx")).toBe("office");
    expect(classifyKnowledgeFile("a.txt")).toBe("text");
  });

  it("magic bytes helpers", () => {
    expect(looksLikePdf(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(
      true,
    );
    expect(looksLikePdf(new Uint8Array([0x00, 0x01]))).toBe(false);
    expect(looksLikeZip(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
  });

  it("extractXlsxTextFromZip reads shared strings + sheet", () => {
    const shared = `<?xml version="1.0"?>
      <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
        <si><t>Boleto</t></si>
        <si><t>Multa</t></si>
      </sst>`;
    const sheet = `<?xml version="1.0"?>
      <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
        <sheetData>
          <row>
            <c t="s"><v>0</v></c>
            <c t="s"><v>1</v></c>
            <c><v>42</v></c>
          </row>
        </sheetData>
      </worksheet>`;
    const zipped = zipSync({
      "xl/sharedStrings.xml": strToU8(shared),
      "xl/worksheets/sheet1.xml": strToU8(sheet),
    });
    const text = extractXlsxTextFromZip(zipped);
    expect(text).toContain("Boleto");
    expect(text).toContain("Multa");
    expect(text).toContain("42");
  });
});
