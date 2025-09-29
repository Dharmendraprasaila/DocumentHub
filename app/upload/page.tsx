"use client";

import { useEffect, useState } from "react";

type Subject = {
  id: string;
  year: number;
  semester: number;
  subject_code: string;
  subject_name: string;
};

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState("exam_paper");
  const [subjectId, setSubjectId] = useState("");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/subjects", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load subjects");
        const data = (await res.json()) as Subject[];
        setSubjects(data);
      } catch (e: any) {
        setMsg("❌ " + e.message);
      }
    })();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (!file || !title || !docType || !subjectId) {
      setMsg("❌ All fields are required.");
      return;
    }
    try {
      setLoading(true);
      const form = new FormData();
      form.append("file", file);
      form.append("title", title);
      form.append("docType", docType);
      form.append("subjectId", subjectId);

      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      if (data.message === "This file is already uploaded") {
        setMsg("ℹ️ This file is already uploaded");
      } else {
        setMsg("✅ Upload successful");
      }
      setFile(null);
      setTitle("");
      // keep selected subject/docType
    } catch (e: any) {
      setMsg("❌ " + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Upload Document</h1>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block">
          <span className="block mb-1">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border p-2 w-full rounded"
            placeholder="e.g., Midterm 1"
          />
        </label>

        <label className="block">
          <span className="block mb-1">Subject</span>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="border p-2 w-full rounded"
          >
            <option value="" disabled>
              {subjects.length ? "Select subject" : "Loading subjects..."}
            </option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {`Y${s.year}S${s.semester} • ${s.subject_code} — ${s.subject_name}`}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block mb-1">Document Type</span>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="border p-2 w-full rounded"
          >
            <option value="exam_paper">Exam Paper</option>
            <option value="assignment">Assignment</option>
            <option value="lab_report">Lab Report</option>
            <option value="notes">Notes</option>
            <option value="ppt">PPT</option>
            <option value="syllabus">Syllabus</option>
          </select>
        </label>

        <label className="block">
          <span className="block mb-1">File</span>
          <input
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="border p-2 w-full rounded"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          {loading ? "Uploading..." : "Upload"}
        </button>
      </form>

      {msg && <p className="mt-2">{msg}</p>}
    </div>
  );
}