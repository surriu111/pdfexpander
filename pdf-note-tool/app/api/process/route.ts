import { PDFDocument } from "pdf-lib";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const mode = (formData.get("mode") as string) || "annotate";
    const side = (formData.get("side") as string) || "right";
    const margin = Number(formData.get("margin")) || 120;

    console.log("API received:", {
      hasFile: !!file,
      fileName: file?.name,
      mode,
      side,
      margin,
    });

    if (!file) {
      return Response.json(
        { success: false, message: "Missing file" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const originalPdf = await PDFDocument.load(bytes);
    const newPdf = await PDFDocument.create();

    const originalPages = originalPdf.getPages();

    for (const originalPage of originalPages) {
      const { width, height } = originalPage.getSize();
      const embeddedPage = await newPdf.embedPage(originalPage);

      if (mode === "annotate") {
        let newWidth = width;
        let offsetX = 0;

        if (side === "right") {
          newWidth = width + margin;
          offsetX = 0;
        } else if (side === "left") {
          newWidth = width + margin;
          offsetX = margin;
        } else if (side === "both") {
          newWidth = width + margin * 2;
          offsetX = margin;
        }

        const newPage = newPdf.addPage([newWidth, height]);

        newPage.drawPage(embeddedPage, {
          x: offsetX,
          y: 0,
          width,
          height,
        });
      } else {
        const newPage = newPdf.addPage([width, height]);

        newPage.drawPage(embeddedPage, {
          x: 0,
          y: 0,
          width,
          height,
        });
      }
    }

    const outputBytes = await newPdf.save();

    return new Response(Buffer.from(outputBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="processed-${file.name}"`,
      },
    });
  } catch (error) {
    console.error("PDF processing error:", error);

    return Response.json(
      { success: false, message: "Failed to process PDF" },
      { status: 500 }
    );
  }
}