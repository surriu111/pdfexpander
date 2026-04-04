"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [side, setSide] = useState("right");
  const [margin, setMargin] = useState(120);
  const [hoverMode, setHoverMode] = useState<string | null>(null);

  const annotateInputRef = useRef<HTMLInputElement>(null);
  const spacingInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (selectedFile: File, mode: string) => {
    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile, selectedFile.name);
      formData.append("mode", mode);
      formData.append("side", side);
      formData.append("margin", String(margin));

      const res = await fetch("/api/process", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const text = await res.text();
        console.log("API error response:", text);
        throw new Error("处理失败");
      }

      const blob = await res.blob();
      const downloadUrl = URL.createObjectURL(blob);

      const params = new URLSearchParams({
        fileName: `processed-${selectedFile.name}`,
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
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-10">
      <h1 className="text-3xl font-bold mb-4 text-center">
        PDF Note Optimizer
      </h1>

      <p className="text-gray-600 mb-8 text-center max-w-md">
        一键优化 PDF 排版，方便导入 GoodNotes / Notability 做笔记
      </p>

      <div className="flex gap-6 flex-col md:flex-row">
        {/* 批注模式 */}
        <div
          className="border rounded-2xl p-6 w-80 shadow-sm transition hover:shadow-lg"
          onMouseEnter={() => setHoverMode("annotate")}
          onMouseLeave={() => setHoverMode(null)}
        >
          <h2 className="text-xl font-semibold mb-2">批注模式</h2>
          <p className="text-sm text-gray-500 mb-4">
            保留原版内容，在页边增加可写空间
          </p>

          {hoverMode === "annotate" && (
            <div className="mb-4 border-t pt-4">
              <label className="block text-sm mb-2">留白位置</label>

              <div className="flex gap-3 mb-4">
                {["left", "right", "both"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSide(s);
                    }}
                    className={`px-3 py-1 rounded-lg border ${
                      side === s ? "bg-black text-white" : "bg-white"
                    }`}
                  >
                    {s === "left" ? "左侧" : s === "right" ? "右侧" : "双侧"}
                  </button>
                ))}
              </div>

              <label className="block text-sm mb-2">
                留白宽度：{margin}px
              </label>


              <input
                type="range"
                min={60}
                max={200}
                step={20}
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                onClick={(e) => e.stopPropagation()}
                className="w-full"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => annotateInputRef.current?.click()}
            className="rounded-xl bg-black text-white px-4 py-2 hover:opacity-90 transition"
            disabled={loading}
          >
            上传 PDF
          </button>

          <input
            ref={annotateInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const selectedFile = e.target.files?.[0];
              if (selectedFile) {
                handleFile(selectedFile, "annotate");
              }
              e.currentTarget.value = "";
            }}
          />
        </div>

        {/* 行间笔记模式 */}
        <div className="border rounded-2xl p-6 w-80 shadow-sm transition hover:shadow-lg">
          <h2 className="text-xl font-semibold mb-2">自由笔记模式</h2>
          <p className="text-sm text-gray-500 mb-4">
            自由选择区域扩展，适合精细标注与学习
          </p>

          <button
            type="button"
            onClick={() => router.push("/stretch")}
            className="rounded-xl bg-black text-white px-4 py-2 hover:opacity-90 transition"
            disabled={loading}
          >
            进入模式
          </button>

          <input
            ref={spacingInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const selectedFile = e.target.files?.[0];
              if (selectedFile) {
                handleFile(selectedFile, "spacing");
              }
              e.currentTarget.value = "";
            }}
          />
        </div>
      </div>

      {loading && (
        <div className="mt-8 text-sm text-gray-600">
          正在上传并处理文件...
        </div>
      )}

      {error && <div className="mt-8 text-sm text-red-600">{error}</div>}
    </main>
  );
}