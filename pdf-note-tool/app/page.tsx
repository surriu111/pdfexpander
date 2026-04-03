"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const annotateRef = useRef<HTMLInputElement>(null);
  const spacingRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleClick = (mode: string) => {
    if (mode === "annotate") annotateRef.current?.click();
    if (mode === "spacing") spacingRef.current?.click();
  };

const handleFile = async (file: File, mode: string) => {
  setLoading(true);
  setError("");

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("mode", mode);

    const res = await fetch("/api/process", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      throw new Error("处理失败");
    }

    const blob = await res.blob();
    const downloadUrl = URL.createObjectURL(blob);

    const params = new URLSearchParams({
      fileName: `processed-${file.name}`,
      mode,
      downloadUrl,
    });

    router.push(`/result?${params.toString()}`);
  } catch (err) {
    setError(err instanceof Error ? err.message : "Something went wrong");
  } finally {
    setLoading(false);
  }
};

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      <h1 className="text-3xl font-bold mb-4 text-center">
        PDF Note Optimizer
      </h1>

      <p className="text-gray-600 mb-10 text-center max-w-md">
        一键优化 PDF 排版，方便导入 GoodNotes / Notability 做笔记
      </p>

      <div className="flex gap-6 flex-col md:flex-row">
        <div
          onClick={() => !loading && handleClick("annotate")}
          className="cursor-pointer border rounded-2xl p-6 w-72 hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold mb-2">批注模式</h2>
          <p className="text-sm text-gray-500">
            保留原版内容，在页边增加可写空间
          </p>

          <input
            type="file"
            accept="application/pdf"
            ref={annotateRef}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file, "annotate");
            }}
          />
        </div>

        <div
          onClick={() => !loading && handleClick("spacing")}
          className="cursor-pointer border rounded-2xl p-6 w-72 hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold mb-2">行间笔记模式</h2>
          <p className="text-sm text-gray-500">
            拉开行距，方便在句子之间做笔记
          </p>

          <input
            type="file"
            accept="application/pdf"
            ref={spacingRef}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file, "spacing");
            }}
          />
        </div>
      </div>

      {loading && (
        <div className="mt-8 text-sm text-gray-600">
          正在上传并处理文件...
        </div>
      )}

      {error && (
        <div className="mt-8 text-sm text-red-600">
          {error}
        </div>
      )}
    </main>
  );
}