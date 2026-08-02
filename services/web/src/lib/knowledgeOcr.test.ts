import { describe, expect, it } from "vitest";
import { buildImageKnowledgeBody } from "./knowledgeOcr";

describe("knowledgeOcr ADR-NX-026", () => {
  it("buildImageKnowledgeBody includes OCR and optional description", () => {
    const body = buildImageKnowledgeBody({
      fileName: "nota.png",
      mimeType: "image/png",
      bytes: 1200,
      ocrText: "Boleto 123",
      description: "scan balcão",
    });
    expect(body).toContain("nota.png");
    expect(body).toContain("--- OCR ---");
    expect(body).toContain("Boleto 123");
    expect(body).toContain("--- descrição ---");
    expect(body).toContain("scan balcão");
    expect(body).toContain("tesseract.js");
  });

  it("buildImageKnowledgeBody works with OCR only", () => {
    const body = buildImageKnowledgeBody({
      fileName: "x.jpg",
      mimeType: "image/jpeg",
      bytes: 10,
      ocrText: "hello",
    });
    expect(body).toContain("hello");
    expect(body).not.toContain("--- descrição ---");
  });
});
