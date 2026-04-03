import { PDFDocument } from "pdf-lib";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const mode = formData.get("mode") as string | null;

    if (!file || !mode) {
      return Response.json(
        { success: false, message: "Missing file or mode" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const originalPdf = await PDFDocument.load(bytes);
    const newPdf = await PDFDocument.create();

    const pages = await newPdf.copyPages(
      originalPdf,
      originalPdf.getPageIndices()
    );

    for (const page of pages) {
      const { width, height } = page.getSize();

      if (mode === "annotate") {
        const marginRight = 140;
        const scale = 0.8;

        const embeddedPage = await newPdf.embedPage(page);
        const scaledWidth = width * scale;
        const scaledHeight = height * scale;

        const newPage = newPdf.addPage([width + marginRight, height]);

        newPage.drawPage(embeddedPage, {
          x: 20,
          y: (height - scaledHeight) / 2,
          xScale: scale,
          yScale: scale,
        });
      } else {
        // 暂时先不给 spacing 做真实处理，先原样输出
        newPdf.addPage([width, height]).drawPage(await newPdf.embedPage(page));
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
    console.error(error);
    return Response.json(
      { success: false, message: "Failed to process PDF" },
      { status: 500 }
    );
  }
}