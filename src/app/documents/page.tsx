"use client";

import { useEffect, useState } from "react";

type Document = {
  id: string;
  title: string;
  doc_type: string;
  created_at: string;
  url: string | null;
};

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Document[]>([]);

  useEffect(() => {
    fetch("/api/documents")
      .then((res) => res.json())
      .then(setDocs)
      .catch((err) => console.error("Fetch failed", err));
  }, []);

  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-4">Uploaded Documents</h1>
      <table className="min-w-full border">
        <thead>
          <tr className="bg-gray-100">
            <th className="border px-2 py-1">Title</th>
            <th className="border px-2 py-1">Type</th>
            <th className="border px-2 py-1">Uploaded</th>
            <th className="border px-2 py-1">Action</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((doc) => (
            <tr key={doc.id}>
              <td className="border px-2 py-1">{doc.title}</td>
              <td className="border px-2 py-1">{doc.doc_type}</td>
              <td className="border px-2 py-1">
                {new Date(doc.created_at).toLocaleString()}
              </td>
              <td className="border px-2 py-1 text-blue-600 underline">
                {doc.url ? (
                  <a href={doc.url} target="_blank" rel="noopener noreferrer">
                    Open
                  </a>
                ) : (
                  "No link"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}