"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";

function ResultContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const fileName = searchParams.get("fileName");
  const mode = searchParams.get("mode");
  const downloadUrl = searchParams.get("downloadUrl");

  const modeLabel =
    mode === "annotate"
      ? "批注模式"
      : mode === "spacing"
      ? "行间笔记模式"
      : "未知模式";

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-xl rounded-2xl border p-8 shadow-sm">
        <h1 className="text-2xl font-bold mb-4">处理成功</h1>

        <p className="text-sm text-gray-700 mb-2">
          文件名：{fileName || "未知文件"}
        </p>

        <p className="text-sm text-gray-700 mb-6">模式：{modeLabel}</p>

        <div className="flex gap-3">
          <button
            onClick={() => router.push("/")}
            className="rounded-xl border px-4 py-2 hover:bg-gray-50 transition"
          >
            再处理一个文件
          </button>

          {downloadUrl ? (
            <a
              href={downloadUrl}
              download={fileName || "processed.pdf"}
              className="rounded-xl bg-black text-white px-4 py-2 hover:opacity-90 transition"
            >
              下载文件
            </a>
          ) : (
            <button
              disabled
              className="rounded-xl bg-gray-300 text-white px-4 py-2 cursor-not-allowed"
            >
              下载文件
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ResultPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center px-6">
          <div className="w-full max-w-xl rounded-2xl border p-8 shadow-sm">
            <h1 className="text-2xl font-bold mb-4">处理中...</h1>
            <p className="text-sm text-gray-700">正在加载结果页面</p>
          </div>
        </main>
      }
    >
      <ResultContent />
    </Suspense>
  );
}